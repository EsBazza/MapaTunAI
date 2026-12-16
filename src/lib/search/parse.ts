/**
 * Turns what someone types into the search box ("tulay cebu 2024", "flood
 * control bulacan hindi nasimulan") into filters plus the words left over.
 *
 * Pure: the places come in as a PlaceIndex (see places.ts), so this is tested
 * without a database. Everything the parser understood is returned as terms,
 * shown as chips; each carries the query without it, so a wrong guess is one tap
 * to undo. Words in "double quotes" are never interpreted.
 */
import { CATEGORY_GROUPS, type CategoryGroup } from './categories';

export type PlaceKind = 'region' | 'province' | 'city';

export interface Place {
  kind: PlaceKind;
  /** Region.id, Province.id, or the city's 10-digit PSGC. */
  id: string;
  name: string;
  /** For a city: its province; for a province: its region. */
  parentId: string | null;
}

export interface PlaceIndex {
  byKey: Map<string, Place[]>;
  /** Places by id, to check what lies inside what. */
  byId: Map<string, Place>;
}

export type ProjectStatus = 'Completed' | 'On-Going' | 'For Procurement' | 'Not Yet Started' | 'Terminated';
export type SearchFlag = 'neverStarted' | 'stalled' | 'flagged';

export type Term =
  | { kind: 'place'; label: string; places: Place[]; without: string }
  | { kind: 'category'; label: string; group: CategoryGroup; without: string }
  | { kind: 'status'; label: string; status: ProjectStatus; without: string }
  | { kind: 'flag'; label: string; flag: SearchFlag; without: string }
  | { kind: 'year'; label: string; year: string; without: string }
  | { kind: 'contract'; label: string; id: string; without: string };

export interface ParsedQuery {
  terms: Term[];
  /** Words and quoted phrases left to match against names, contractors and IDs. */
  text: string[];
  /** Things asked for that the data can't answer yet, in plain words. */
  notices: string[];
}

/** Lowercase, no accents (ñ → n), punctuation to spaces: how both sides are compared. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set(
  (
    // English
    'a an and all any at by for from in near of on or show the to with list find me ' +
    'project projects' +
    // Filipino
    ' ang ay at mga na ng nang ni para sa yung iyong ung lahat malapit proyekto'
  ).split(' ')
);

type Intent =
  | { kind: 'category'; group: CategoryGroup }
  | { kind: 'status'; status: ProjectStatus; label: string }
  | { kind: 'flag'; flag: SearchFlag; label: string }
  | { kind: 'notice'; text: string };

const LATE =
  'DPWH doesn’t publish target dates yet, so we can’t tell which projects are late. Showing every match instead.';
const PAYMENT =
  'DPWH doesn’t publish payment amounts yet, so we can’t compare money paid with work done. Showing every match instead.';

const INTENT_WORDS: Array<[string[], Intent]> = [
  ...CATEGORY_GROUPS.map((g): [string[], Intent] => [g.words, { kind: 'category', group: g }]),
  [['completed', 'complete', 'finished', 'done', 'tapos', 'tapos na', 'natapos', 'yari na'], { kind: 'status', status: 'Completed', label: 'Completed' }],
  [['ongoing', 'on going', 'in progress', 'ginagawa', 'ginagawa pa'], { kind: 'status', status: 'On-Going', label: 'Ongoing' }],
  [['terminated', 'cancelled', 'canceled', 'cancellation', 'kinansela', 'kanselado', 'itinigil'], { kind: 'status', status: 'Terminated', label: 'Cancelled' }],
  [['for procurement', 'procurement', 'for bidding', 'bidding'], { kind: 'status', status: 'For Procurement', label: 'For procurement' }],
  [
    [
      'not started', 'never started', 'not yet started', 'hasn t started', 'hasnt started',
      'hindi nasimulan', 'di nasimulan', 'hindi pa nasisimulan', 'di pa nasisimulan', 'hindi sinimulan', 'hindi pa nagsisimula',
    ],
    { kind: 'flag', flag: 'neverStarted', label: 'Hasn’t started' },
  ],
  [['flagged', 'red flag', 'red flags', 'warning', 'warnings', 'warning sign', 'warning signs', 'kahina hinala', 'babala', 'may babala', 'mga babala'], { kind: 'flag', flag: 'flagged', label: 'Any warning sign' }],
  // "Late" needs a deadline DPWH doesn't publish; "delayed" and "stalled" mean slow progress, which the record shows.
  [['late', 'overdue', 'past deadline', 'huli', 'lampas sa deadline'], { kind: 'notice', text: LATE }],
  [
    ['slow', 'slow progress', 'delayed', 'delay', 'behind', 'stalled', 'abandoned', 'mabagal', 'naantala', 'atrasado', 'tengga', 'nakatengga', 'inabandona'],
    { kind: 'flag', flag: 'stalled', label: 'Slow progress' },
  ],
  [['unpaid', 'overpaid', 'paid', 'payment', 'bayad', 'binayaran'], { kind: 'notice', text: PAYMENT }],
];

const INTENTS = new Map<string, Intent>();
for (const [words, intent] of INTENT_WORDS) for (const w of words) INTENTS.set(normalize(w), intent);

/** DPWH contract IDs: 24CD0103, 24K10057. */
const CONTRACT_ID = /^\d{2}[a-z][a-z0-9]\d{4}$/i;
const MAX_WORDS = 5;

const KIND_LABEL: Record<PlaceKind, string> = { region: 'region', province: 'province', city: 'city or town' };

/** "Cebu (province)"; region names already say what they are ("Region XI (Davao Region)"). */
function placeLabel(p: Place): string {
  return p.kind === 'region' ? p.name : `${p.name} (${KIND_LABEL[p.kind]})`;
}

/** One word or quoted phrase of the query; parts are its normalized words. */
interface Piece {
  raw: string;
  quoted: boolean;
  words: string[];
}

function split(q: string): Piece[] {
  const pieces: Piece[] = [];
  const re = /"([^"]*)"|(\S+)/g;
  for (const m of q.matchAll(re)) {
    if (m[1] !== undefined) {
      const phrase = m[1].trim();
      if (phrase) pieces.push({ raw: `"${phrase}"`, quoted: true, words: [] });
    } else {
      const words = normalize(m[2]).split(' ').filter(Boolean);
      // Keep a contract ID's own spelling.
      if (words.length) pieces.push({ raw: m[2], quoted: false, words });
    }
  }
  return pieces;
}

/** "City of Malolos" → "Malolos": how a town is written inside project names. */
export function placeBaseName(name: string): string {
  return name.replace(/^(?:science\s+)?city of\s+/i, '').replace(/\s+city$/i, '').trim();
}

/** The keys a place can be typed as. */
export function placeKeys(p: Place): string[] {
  const keys = new Set<string>([normalize(p.name)]);
  if (p.kind === 'city') {
    const base = normalize(placeBaseName(p.name));
    keys.add(base);
    keys.add(`${base} city`);
  }
  if (p.kind === 'region') {
    // "Region IV-A (CALABARZON)" → "calabarzon", "region iv a", "region 4a"
    const inner = p.name.match(/\(([^)]+)\)/)?.[1];
    if (inner) {
      keys.add(normalize(inner));
      keys.add(normalize(inner.replace(/\s+region$/i, '')));
    }
    const roman = p.name.match(/^Region\s+([IVX]+)(?:-([AB]))?/i);
    if (roman) {
      const n = romanToInt(roman[1]);
      const suffix = (roman[2] ?? '').toLowerCase();
      keys.add(normalize(`region ${roman[1]}${suffix ? ` ${suffix}` : ''}`));
      keys.add(`region ${n}${suffix}`);
      if (suffix) keys.add(`region ${n} ${suffix}`);
    }
    keys.add(normalize(p.name.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+region$/i, '')));
  }
  if (p.kind === 'province' && /^metropolitan manila$/i.test(p.name)) keys.add('metro manila');
  return [...keys].filter((k) => k.length >= 3);
}

function romanToInt(r: string): number {
  const v: Record<string, number> = { i: 1, v: 5, x: 10 };
  let n = 0;
  const s = r.toLowerCase();
  for (let i = 0; i < s.length; i++) {
    const cur = v[s[i]];
    const next = v[s[i + 1]] ?? 0;
    n += cur < next ? -cur : cur;
  }
  return n;
}

export function buildPlaceIndex(places: Place[]): PlaceIndex {
  const byKey = new Map<string, Place[]>();
  const byId = new Map<string, Place>();
  // A bare name means the bigger area: "cebu" is the province, "cebu city" the city.
  const rank: Record<PlaceKind, number> = { region: 0, province: 1, city: 2 };
  for (const p of places) {
    byId.set(`${p.kind}:${p.id}`, p);
    for (const key of placeKeys(p)) {
      const list = byKey.get(key) ?? [];
      if (list.length && rank[list[0].kind] < rank[p.kind]) continue;
      if (list.length && rank[list[0].kind] > rank[p.kind]) list.length = 0;
      list.push(p);
      byKey.set(key, list);
    }
  }
  return { byKey, byId };
}

/** True when `inner` lies inside `outer` (a city in a province or region, a province in a region). */
function within(inner: Place, outer: Place, index: PlaceIndex): boolean {
  let cur: Place | undefined = inner;
  for (let i = 0; cur && i < 2; i++) {
    const parentKind: PlaceKind | null = cur.kind === 'city' ? 'province' : cur.kind === 'province' ? 'region' : null;
    if (!parentKind || !cur.parentId) return false;
    if (parentKind === outer.kind && cur.parentId === outer.id) return true;
    cur = index.byId.get(`${parentKind}:${cur.parentId}`);
  }
  return false;
}

export function parseQuery(q: string, places: PlaceIndex): ParsedQuery {
  const pieces = split(q);
  // Each match covers a run of pieces; what it covers is dropped from `without`.
  type Match = { from: number; to: number; make: (without: string) => Term | null; notice?: string };
  const matches: Match[] = [];
  const text: string[] = [];
  const notices = new Set<string>();

  // Flatten unquoted words with the piece each came from, so a phrase can span pieces.
  const flat: Array<{ word: string; piece: number }> = [];
  pieces.forEach((p, i) => p.words.forEach((word) => flat.push({ word, piece: i })));

  let i = 0;
  while (i < flat.length) {
    const piece = pieces[flat[i].piece];
    if (piece.words.length === 1 && CONTRACT_ID.test(piece.raw)) {
      const id = piece.raw.toUpperCase();
      matches.push({ from: flat[i].piece, to: flat[i].piece, make: (without) => ({ kind: 'contract', label: `Contract ${id}`, id, without }) });
      i++;
      continue;
    }
    const year = flat[i].word;
    if (/^20[0-3]\d$/.test(year) && piece.words.length === 1) {
      matches.push({ from: flat[i].piece, to: flat[i].piece, make: (without) => ({ kind: 'year', label: `Year ${year}`, year, without }) });
      i++;
      continue;
    }

    let found = false;
    for (let n = Math.min(MAX_WORDS, flat.length - i); n >= 1 && !found; n--) {
      // A phrase must not stop halfway through a typed word ("tawi" of "tawi-tawi").
      const last = flat[i + n - 1];
      if (flat[i + n] && flat[i + n].piece === last.piece) continue;
      if (i > 0 && flat[i - 1].piece === flat[i].piece) break;
      const key = flat.slice(i, i + n).map((f) => f.word).join(' ');
      const from = flat[i].piece;
      const to = last.piece;
      const intent = INTENTS.get(key);
      if (intent) {
        if (intent.kind === 'notice') {
          notices.add(intent.text);
          matches.push({ from, to, make: () => null });
        } else if (intent.kind === 'category') {
          const group = intent.group;
          matches.push({ from, to, make: (without) => ({ kind: 'category', label: group.label, group, without }) });
        } else if (intent.kind === 'status') {
          const { status, label } = intent;
          matches.push({ from, to, make: (without) => ({ kind: 'status', label, status, without }) });
        } else {
          const { flag, label } = intent;
          matches.push({ from, to, make: (without) => ({ kind: 'flag', label, flag, without }) });
        }
        i += n;
        found = true;
        break;
      }
      const hits = places.byKey.get(key);
      if (hits) {
        matches.push({ from, to, make: (without) => placeTerm(hits, without) });
        i += n;
        found = true;
      }
    }
    if (!found) {
      if (!STOP_WORDS.has(flat[i].word) && flat[i].word.length >= 2) text.push(flat[i].word);
      i++;
    }
  }
  for (const p of pieces) if (p.quoted) text.push(p.raw.slice(1, -1));

  const without = (m: Match) =>
    pieces
      .filter((_, k) => k < m.from || k > m.to)
      .map((p) => p.raw)
      .join(' ');

  let terms = matches.map((m) => m.make(without(m))).filter((t): t is Term => t !== null);
  terms = narrowPlaces(terms, places);
  return { terms, text, notices: [...notices] };
}

function placeTerm(hits: Place[], without: string): Term {
  const first = hits[0];
  const label =
    hits.length === 1
      ? placeLabel(first)
      : `${placeBaseName(first.name)} (${hits.length} ${first.kind === 'city' ? 'towns' : 'places'})`;
  return { kind: 'place', label, places: hits, without };
}

/**
 * "san jose batangas": keep only the San Jose in Batangas, and drop Batangas
 * itself, since the town is the narrower ask. Otherwise places are alternatives.
 */
function narrowPlaces(terms: Term[], index: PlaceIndex): Term[] {
  const placeTerms = terms.filter((t): t is Extract<Term, { kind: 'place' }> => t.kind === 'place');
  if (placeTerms.length < 2) return terms;
  const drop = new Set<Term>();
  for (const t of placeTerms) {
    for (const other of placeTerms) {
      if (t === other) continue;
      const inside = t.places.filter((p) => other.places.some((o) => within(p, o, index)));
      if (inside.length) {
        if (inside.length !== t.places.length) {
          t.places = inside;
          t.label = inside.length === 1 ? placeLabel(inside[0]) : t.label;
        }
        drop.add(other);
      }
    }
  }
  if (!drop.size) return terms;
  // Removing the town's chip should also bring back the wider area it narrowed.
  return terms.filter((t) => !drop.has(t));
}
