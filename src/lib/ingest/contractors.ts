/**
 * Splits DPWH's contractor field into companies. Real examples:
 *
 *   GJD CONSTRUCTION & SUPPLY (25866)
 *   ST. TIMOTHY CONSTRUCTION CORPORATION ([REVOKED] 39196) / STX ENTERPRISES (21547)
 *   SUNWEST, INC. (FORMERLY: SUNWEST CONSTRUCTION & DEVELOPMENT CORPORATION) (15906)
 *   RUDHIL CONSTRUCTION & ENTERPRISES, INC.(FORMERLY R (22901)          <- alias cut off by DPWH
 *   TOKWING CONSTRUCTION, CORP.(FOR;  TOKWING CONSTRUC (9650)
 *
 * " / " separates joint-venture members. The number at the end is the PCAB
 * licence number, which identifies a company better than its spelling does.
 * "[REVOKED]" marks a revoked licence, as published by DPWH.
 */

export interface ContractorMember {
  /** Display name without the licence number or former-name note. */
  name: string;
  /** Upper-case, single-spaced name, for matching when there is no licence number. */
  normName: string;
  /** PCAB licence number without leading zeros, or null. */
  pcabId: string | null;
  revoked: boolean;
  /** Former name as written by DPWH (may be cut off), or null. */
  formerly: string | null;
}

/** Values DPWH uses when no contractor is named. */
const PLACEHOLDERS = new Set(['UNASSIGNED CONTRACTOR', 'DPWH REGISTERED CONTRACTOR', 'N/A', 'NONE', 'TBA', 'TBD']);

/** "(12345)" or "([REVOKED] 12345)" at the end. */
const LICENCE_RE = /\(\s*(\[REVOKED\]\s*)?(\d{2,7})\s*\)\s*$/i;
/** Words DPWH uses to start a former-name note, including its typos and abbreviations. */
const NOTE_WORD = '(?:FORMERLY|FORMELY|FORMER|PREVIOUSLY|FORM\\.|FOR)(?![A-Z])';
/** Where a former-name note opens: "(FORMERLY:", "(FORM.", "(FOR;", "(PREVIOUSLY :". */
const NOTE_OPEN_RE = new RegExp(`\\(\\s*${NOTE_WORD}\\s*[:;.]?\\s*`, 'gi');
/** ", FORMERLY (X)" at the end. */
const FORMER_TRAILING_RE = /,?\s*FORMERLY\s*\(([^)]*)\)\s*$/i;

/**
 * Removes a former-name note from the end of a name. The note runs from its
 * opening word to the end, so it may itself contain brackets
 * ("(FORMERLY:STAND STILL CONSTRUCTION (SSCI) INC.)"). DPWH often cuts notes off
 * ("(FORMERLY R", "(FORME", "(F", or a bare "("), so an opening bracket that is
 * never closed also ends the name.
 */
function splitFormerName(text: string): { name: string; formerly: string | null } {
  const trailing = text.match(FORMER_TRAILING_RE);
  if (trailing) return { name: text.slice(0, trailing.index), formerly: trailing[1] };

  let note: RegExpMatchArray | null = null;
  for (const m of text.matchAll(NOTE_OPEN_RE)) note = m;
  if (note && note.index !== undefined) {
    const formerly = text.slice(note.index + note[0].length).replace(/\)\s*$/, '');
    return { name: text.slice(0, note.index), formerly: formerly || null };
  }

  const open = text.lastIndexOf('(');
  if (open !== -1 && !text.slice(open).includes(')')) return { name: text.slice(0, open), formerly: null };
  return { name: text, formerly: null };
}

export function normalizeContractorName(name: string): string {
  return name
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*$/, '')
    .trim();
}

function parseMember(part: string): ContractorMember | null {
  let rest = part.trim();
  if (!rest) return null;

  let pcabId: string | null = null;
  let revoked = false;
  const licence = rest.match(LICENCE_RE);
  if (licence) {
    revoked = Boolean(licence[1]);
    pcabId = String(Number(licence[2]));
    rest = rest.slice(0, licence.index).trim();
  }

  const split = splitFormerName(rest);
  const formerly = split.formerly?.replace(/\s+/g, ' ').trim() || null;
  const name = split.name.replace(/\s+/g, ' ').replace(/[\s,]+$/, '').trim();
  if (name.length < 2) return null;
  const normName = normalizeContractorName(name);
  if (PLACEHOLDERS.has(normName)) return null;
  return { name, normName, pcabId, revoked, formerly };
}

/** The companies named in one project's contractor field, in the order DPWH lists them. Duplicates are dropped. */
export function parseContractorMembers(raw: string | null | undefined): ContractorMember[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: ContractorMember[] = [];
  for (const part of raw.split(/\s*\/\s*/)) {
    const m = parseMember(part);
    if (!m) continue;
    const key = contractorKey(m);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return out;
}

/** One key per company: the licence number when there is one, otherwise the normalized name. */
export function contractorKey(m: Pick<ContractorMember, 'pcabId' | 'normName'>): string {
  return m.pcabId ? `pcab:${m.pcabId}` : `name:${m.normName}`;
}
