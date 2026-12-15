/**
 * Format a PHP currency value with peso sign.
 * Uses K for thousands, M for millions, B for billions, T for trillions.
 */
export function formatCurrency(value: number): string {
  if (value >= 1_000_000_000_000) {
    return `₱${(value / 1_000_000_000_000).toFixed(2)}T`;
  }
  if (value >= 1_000_000_000) {
    return `₱${(value / 1_000_000_000).toFixed(2)}B`;
  }
  if (value >= 1_000_000) {
    return `₱${(value / 1_000_000).toFixed(2)}M`;
  }
  if (value >= 1_000) {
    return `₱${(value / 1_000).toFixed(2)}K`;
  }
  return `₱${value.toFixed(2)}`;
}

/**
 * Format a date using Philippine locale; lang "fil" gives Filipino month names.
 */
export function formatDate(date: Date | string | null, lang: 'en' | 'fil' = 'en'): string {
  if (!date) return 'N/A';
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(lang === 'fil' ? 'fil-PH' : 'en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

/**
 * Format distance in km.
 */
export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)}m away`;
  }
  return `${km.toFixed(1)} km away`;
}

/**
 * Clean contractor name by removing the ID suffix in parentheses.
 * e.g., "PRIME PAVE CONSTRUCTION (36597)" → "PRIME PAVE CONSTRUCTION"
 */
export function cleanContractorName(raw: string): string {
  return raw.replace(/\s*\([^)]*\)\s*$/, '').trim();
}

/**
 * Parse contractor raw string to extract individual contractor names.
 * DPWH joint ventures are separated by " / " or " (JV) " or " JOINT VENTURE ".
 */
export function parseContractors(raw: string): string[] {
  if (!raw) return [];
  const parts = raw.split(/\s*(?:\/|\(JV\)|JOINT\s+VENTURE|\s+JV\s+)\s*/i);
  return parts
    .map((p) => cleanContractorName(p.trim()))
    .filter((p) => p.length > 2);
}

const KEEP_UPPER = new Set([
  'DPWH', 'NCR', 'CAR', 'BARMM', 'ARMM', 'LGU', 'DEO', 'RO', 'PHP', 'COA', 'DOH', 'DEPED', 'CHED', 'TESDA', 'DILG', 'NIA',
  'MRT', 'LRT', 'RCDG', 'PCCP', 'RCBC', 'RCPC', 'NAIA', 'SM', 'ICT', 'MCC', 'SGA', 'PS', 'CS', 'ES', 'HS', 'NHS', 'II', 'III',
  'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'JV', 'INC', 'CO', 'CORP', 'OPC',
]);
const KEEP_LOWER = new Set(['and', 'of', 'the', 'along', 'to', 'in', 'at', 'for', 'with', 'on', 'from', 'by', 'ng', 'sa', 'na', 'de', 'del', 'or']);

/**
 * DPWH writes titles and company names in capitals. For reading on screen:
 * "BANK IMPROVEMENT ALONG STA. MARIA RIVER, STA. 09+304" → "Bank Improvement along Sta. Maria River, Sta. 09+304".
 * Codes with digits, Roman numerals and known acronyms stay as they are. Text that
 * is not mostly capitals is returned unchanged.
 */
export function readableCase(s: string): string {
  const letters = s.replace(/[^A-Za-z]/g, '');
  if (letters.length < 4 || letters.replace(/[^A-Z]/g, '').length / letters.length < 0.8) return s;
  let first = true;
  return s.replace(/[A-Za-z][A-Za-z'’]*/g, (word, offset: number) => {
    const isFirst = first;
    first = false;
    const before = s[offset - 1] ?? '';
    const after = s[offset + word.length] ?? '';
    // Part of a code such as 09+304, K0123, 3B: leave it.
    if (/\d/.test(before) || /\d/.test(after)) return word;
    const upper = word.toUpperCase();
    if (KEEP_UPPER.has(upper.replace(/[^A-Z]/g, ''))) return upper === 'INC' || upper === 'CO' || upper === 'CORP' ? word[0] + word.slice(1).toLowerCase() : word;
    const lower = word.toLowerCase();
    if (!isFirst && KEEP_LOWER.has(lower) && before !== '(') return lower;
    return lower[0].toUpperCase() + lower.slice(1);
  });
}
