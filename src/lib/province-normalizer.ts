/**
 * Province name normalizer.
 * DPWH records name the implementing district office ("Pampanga 1st DEO",
 * "Quezon City DEO") instead of a province. This maps them to our provinces.
 *
 * Exact matches only. The old partial matching filed "Cagayan de Oro City DEO"
 * under Cagayan, "Quezon City DEO" under Quezon province and "Isabela City DEO"
 * under Isabela, and region-level records under the region's first province
 * (the ~50k "Ilocos Norte" rows). Unmappable records now return null, and the
 * location resolver (src/lib/location) works out the rest.
 */
import { CITY_PROVINCES, normTitle } from '@/lib/location/title';

/** Office names that are not a province name, after the DEO suffix is removed. */
const FALLBACK_MAP: Record<string, string> = {
  'metro manila': 'Metropolitan Manila',
  'tacloban city': 'Leyte',
  'bacolod city': 'Negros Occidental',
  'cebu city': 'Cebu',
  'cagayan de oro city': 'Misamis Oriental',
  'cagayan de oro': 'Misamis Oriental',
  'general santos city': 'South Cotabato',
  'iloilo city': 'Iloilo',
  'davao city': 'Davao del Sur',
  'zamboanga city': 'Zamboanga del Sur',
  'quezon city': 'Metropolitan Manila',
  'isabela city': 'Basilan',
};

/** DEO suffixes to strip, most specific first. " City" is kept: it changes the province. */
const DEO_SUFFIXES = [/ \d+(?:st|nd|rd|th) DEO$/i, / DEO$/i];

/**
 * Strip the DEO suffix from a DPWH office name.
 * e.g., "Pampanga 1st DEO" → "Pampanga"; "Tacloban City DEO" → "Tacloban City"
 */
export function stripDeoSuffix(deoName: string): string {
  let result = deoName.trim();
  for (const pattern of DEO_SUFFIXES) {
    if (pattern.test(result)) {
      result = result.replace(pattern, '').trim();
      break;
    }
  }
  return result;
}

/** Candidate province names for an office name, best first. */
export function provinceNameCandidates(deoName: string): string[] {
  const stripped = stripDeoSuffix(deoName);
  const key = stripped.toLowerCase();
  const out: string[] = [];
  if (FALLBACK_MAP[key]) out.push(FALLBACK_MAP[key]);
  const city = CITY_PROVINCES[normTitle(stripped).trim()];
  if (city) out.push(city);
  out.push(stripped);
  // "Batangas City" → Batangas, only after the explicit city list had its say.
  if (/ city$/i.test(stripped)) out.push(stripped.replace(/ city$/i, ''));
  return out;
}

/** @deprecated kept for scripts; returns the best candidate name. */
export function normalizeProvinceName(deoName: string): string | null {
  return provinceNameCandidates(deoName)[0] ?? null;
}

/**
 * Build a lookup function that maps DEO names to province IDs (exact,
 * case-insensitive). Returns null when the office is not a known province.
 */
export function buildProvinceLookup(
  provinces: Array<{ id: string; name: string }>
): (deoName: string, regionName?: string) => string | null {
  const byName = new Map<string, string>();
  for (const p of provinces) byName.set(p.name.toLowerCase(), p.id);

  return (deoName: string): string | null => {
    if (!deoName) return null;
    for (const name of provinceNameCandidates(deoName)) {
      const id = byName.get(name.toLowerCase());
      if (id) return id;
    }
    return null;
  };
}
