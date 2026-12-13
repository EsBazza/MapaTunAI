/**
 * Maps the 2023 PSGC province polygons (public/geo/provinces.json) onto the
 * provinces in our database, which use slightly different units:
 *  - the polygons split Metro Manila into four districts; the DB has one "Metropolitan Manila";
 *  - the polygons list the City of Isabela on its own; the DB (like DPWH) files it under Basilan;
 *  - BARMM's Special Geographic Area has no name and no province.
 */

export interface ProvinceFeatureProps {
  name?: string | null;
  province_name?: string | null;
  adm1_psgc?: number | string | null;
  adm2_psgc?: number | string | null;
}

export interface PolygonTarget {
  /** DB province name, or null when the area is not part of any province. */
  provinceName: string | null;
  /** 10-digit PSGC of the region, as stored in Region.psgcCode. */
  regionPsgc: string;
}

export const normName = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/[^a-z]/g, '');

export const METRO_MANILA = 'Metropolitan Manila';
const SPECIAL_GEOGRAPHIC_AREA_PSGC = '1909900000';

/** Renamed provinces (old polygon name → current DB name). */
const ALIASES: Record<string, string> = {
  compostelavalley: 'Davao de Oro',
  northcotabato: 'Cotabato',
};

export const psgc10 = (code: number | string | null | undefined) =>
  code == null || code === '' ? '' : String(code).padStart(10, '0');

export function polygonTarget(props: ProvinceFeatureProps): PolygonTarget {
  const name = (props.name || props.province_name || '').trim();
  const regionPsgc = psgc10(props.adm1_psgc);
  if (!name && psgc10(props.adm2_psgc) === SPECIAL_GEOGRAPHIC_AREA_PSGC) return { provinceName: null, regionPsgc };
  if (/^NCR\b/i.test(name)) return { provinceName: METRO_MANILA, regionPsgc };
  if (/city of isabela/i.test(name)) return { provinceName: 'Basilan', regionPsgc };
  return { provinceName: ALIASES[normName(name)] ?? name, regionPsgc };
}
