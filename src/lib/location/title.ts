/**
 * Finds the province named in a project title, e.g.
 *   "DAVAO CITY BYPASS CONSTRUCTION PROJECT, PACKAGE I-1, …, DAVAO CITY" → Davao del Sur
 *   "CONSTRUCTION OF MULTI-PURPOSE BUILDING, BRGY. POBLACION 1, TAMPARAN, LANAO DEL SUR" → Lanao del Sur
 *
 * Only province names and city names ("X CITY" / "CITY OF X") count; plain
 * municipality names are too ambiguous ("SAN JOSE" exists in 20 provinces).
 * The longest phrase wins where phrases overlap ("QUEZON CITY" beats "QUEZON"),
 * and when several provinces are named, the last one wins, because addresses
 * run from small to large ("ISABELA, NEGROS OCCIDENTAL").
 */

export interface TitlePhrase {
  phrase: string;
  provinceId: string;
}

/** Uppercase letters and single spaces only, padded so whole words can be found with indexOf. */
export function normTitle(s: string): string {
  const letters = s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]+/g, ' ')
    .trim();
  return ` ${letters} `;
}

/** Extra spellings of DB province names. */
export const PROVINCE_VARIANTS: Record<string, string[]> = {
  'Metropolitan Manila': ['METRO MANILA'],
  'Mountain Province': ['MT PROVINCE', 'MT PROV'],
  'Davao de Oro': ['COMPOSTELA VALLEY'],
  Cotabato: ['NORTH COTABATO'],
  Samar: ['WESTERN SAMAR'],
};

/**
 * Cities that are missing from municities.json or are named differently in
 * titles (highly urbanized cities). Values are DB province names.
 */
export const CITY_PROVINCES: Record<string, string> = {
  'BACOLOD CITY': 'Negros Occidental',
  'CAGAYAN DE ORO': 'Misamis Oriental',
  'ILOILO CITY': 'Iloilo',
  'CEBU CITY': 'Cebu',
  'MANDAUE CITY': 'Cebu',
  'LAPU LAPU CITY': 'Cebu',
  'ZAMBOANGA CITY': 'Zamboanga del Sur',
  'GENERAL SANTOS': 'South Cotabato',
  'TACLOBAN CITY': 'Leyte',
  'ORMOC CITY': 'Leyte',
  'BAGUIO CITY': 'Benguet',
  'PUERTO PRINCESA': 'Palawan',
  'ANGELES CITY': 'Pampanga',
  'OLONGAPO CITY': 'Zambales',
  'BUTUAN CITY': 'Agusan del Norte',
  'ILIGAN CITY': 'Lanao del Norte',
  'LUCENA CITY': 'Quezon',
  'DAVAO CITY': 'Davao del Sur',
  'ISABELA CITY': 'Basilan',
  'QUEZON CITY': 'Metropolitan Manila',
  'CALOOCAN CITY': 'Metropolitan Manila',
  'PASAY CITY': 'Metropolitan Manila',
  'MAKATI CITY': 'Metropolitan Manila',
  'TAGUIG CITY': 'Metropolitan Manila',
  'PASIG CITY': 'Metropolitan Manila',
  'PARANAQUE': 'Metropolitan Manila',
  'MANDALUYONG': 'Metropolitan Manila',
  'MARIKINA': 'Metropolitan Manila',
  'VALENZUELA CITY': 'Metropolitan Manila',
  'MALABON': 'Metropolitan Manila',
  'NAVOTAS': 'Metropolitan Manila',
  'MUNTINLUPA': 'Metropolitan Manila',
  'LAS PINAS': 'Metropolitan Manila',
  'CITY OF MANILA': 'Metropolitan Manila',
};

/**
 * Province names are also people and streets ("MANUEL L. QUEZON ELEMENTARY
 * SCHOOL", "RIZAL AVENUE", "QUIRINO HIGHWAY"): a match next to one of these
 * words is not a place mention.
 */
const NOT_A_PLACE_AFTER = new Set([
  'AVENUE', 'AVE', 'HIGHWAY', 'HWY', 'BLVD', 'BOULEVARD', 'STREET', 'ST', 'ROAD', 'RD', 'DRIVE', 'EXTENSION',
  'ELEMENTARY', 'ES', 'HIGH', 'NHS', 'NATIONAL', 'MEMORIAL', 'SCHOOL', 'BRIDGE', 'PARK', 'MONUMENT', 'CIRCLE',
]);
const NOT_A_PLACE_BEFORE = new Set(['JOSE', 'MANUEL', 'L', 'PRES', 'PRESIDENT', 'ELPIDIO', 'DR', 'GEN', 'SEN', 'SENATOR']);

export class TitleMatcher {
  private readonly phrases: Array<{ text: string; provinceId: string }>;

  constructor(phrases: TitlePhrase[]) {
    // Longest first, so overlap resolution can take the first accepted span.
    this.phrases = phrases
      .map((p) => ({ text: normTitle(p.phrase), provinceId: p.provinceId }))
      .filter((p) => p.text.trim().length >= 4)
      .sort((a, b) => b.text.length - a.text.length);
  }

  /**
   * The province named in the title, or null.
   * allowed: when set, only provinces in this set count (e.g. the office's region).
   */
  match(title: string | null | undefined, allowed?: (provinceId: string) => boolean): string | null {
    if (!title) return null;
    const text = normTitle(title);
    const taken: Array<[number, number]> = [];
    let last: { at: number; provinceId: string } | null = null;

    for (const p of this.phrases) {
      let from = 0;
      for (;;) {
        const at = text.indexOf(p.text, from);
        if (at === -1) break;
        from = at + 1;
        // Spans share the padding spaces at their edges; compare the letters only.
        const start = at + 1;
        const end = at + p.text.length - 1;
        if (taken.some(([s, e]) => start < e && end > s)) continue;
        taken.push([start, end]);
        const after = text.slice(end + 1, text.indexOf(' ', end + 1));
        const before = text.slice(text.lastIndexOf(' ', start - 2) + 1, start - 1);
        if (NOT_A_PLACE_AFTER.has(after) || NOT_A_PLACE_BEFORE.has(before)) continue;
        if (allowed && !allowed(p.provinceId)) continue;
        if (!last || at > last.at) last = { at, provinceId: p.provinceId };
      }
    }
    return last?.provinceId ?? null;
  }
}

/** Builds phrases from DB provinces, the city list above and city polygons' names. */
export function buildTitlePhrases(input: {
  provinces: Array<{ id: string; name: string }>;
  /** City names from municities.json with their DB province id (null if unknown). */
  cities: Array<{ name: string; provinceId: string | null }>;
}): TitlePhrase[] {
  const idByName = new Map(input.provinces.map((p) => [p.name, p.id]));
  const out: TitlePhrase[] = [];

  for (const p of input.provinces) {
    out.push({ phrase: p.name, provinceId: p.id });
    for (const v of PROVINCE_VARIANTS[p.name] ?? []) out.push({ phrase: v, provinceId: p.id });
  }

  // "City of X" / "X City" → both spellings; drop names shared by several provinces.
  const cityProvinces = new Map<string, Set<string>>();
  for (const c of input.cities) {
    const m = /^city of (.+)$/i.exec(c.name.trim()) ?? /^(.+) city$/i.exec(c.name.trim());
    if (!m || !c.provinceId) continue;
    const base = normTitle(m[1]).trim();
    const set = cityProvinces.get(base) ?? new Set<string>();
    set.add(c.provinceId);
    cityProvinces.set(base, set);
  }
  for (const [base, set] of cityProvinces) {
    if (set.size !== 1) continue;
    const provinceId = [...set][0];
    out.push({ phrase: `${base} CITY`, provinceId }, { phrase: `CITY OF ${base}`, provinceId });
  }

  for (const [phrase, provinceName] of Object.entries(CITY_PROVINCES)) {
    const id = idByName.get(provinceName);
    if (id) out.push({ phrase, provinceId: id });
  }
  return out;
}
