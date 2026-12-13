/**
 * DPWH contract IDs carry the implementing office: "24CD0103" = year 24,
 * office "CD", sequence 0103. Most district offices work in one province, so
 * the office tells us where a project is when its pin is missing.
 *
 * The office table (office-table.json) is built from projects with a real pin
 * by scripts/location/backfill.ts and keyed by PSGC so it survives DB ids.
 */

export interface OfficeTableFile {
  generatedAt: string;
  /** office code → counts of GPS-located projects per province / region PSGC */
  offices: Record<string, { n: number; provinces: Record<string, number>; regions: Record<string, number> }>;
}

export interface OfficeStats {
  n: number;
  /** province id → share of this office's located projects (0–1) */
  provinceShare: Map<string, number>;
  regionShare: Map<string, number>;
  topProvince: { id: string; share: number } | null;
  topRegion: { id: string; share: number } | null;
}

export function officeCode(contractId: string | null | undefined): string | null {
  const m = /^\d{2}([A-Z]{1,2})\d/.exec((contractId ?? '').trim().toUpperCase());
  return m ? m[1] : null;
}

function shares(counts: Record<string, number>, idByPsgc: Map<string, string>, n: number) {
  const map = new Map<string, number>();
  let top: { id: string; share: number } | null = null;
  for (const [psgc, count] of Object.entries(counts)) {
    const id = idByPsgc.get(psgc);
    if (!id || n === 0) continue;
    const share = (map.get(id) ?? 0) + count / n;
    map.set(id, share);
    if (!top || share > top.share) top = { id, share };
  }
  return { map, top };
}

/** Turns the PSGC-keyed file into id-keyed lookups for the resolver. */
export function buildOfficeIndex(
  table: OfficeTableFile,
  provinceIdByPsgc: Map<string, string>,
  regionIdByPsgc: Map<string, string>
): Map<string, OfficeStats> {
  const index = new Map<string, OfficeStats>();
  for (const [code, entry] of Object.entries(table.offices)) {
    const p = shares(entry.provinces, provinceIdByPsgc, entry.n);
    const r = shares(entry.regions, regionIdByPsgc, entry.n);
    index.set(code, { n: entry.n, provinceShare: p.map, regionShare: r.map, topProvince: p.top, topRegion: r.top });
  }
  return index;
}
