/**
 * Works out the one location every page should show for a project.
 * Pure: all lookups come in through ResolveContext (built by ./context.ts).
 *
 * Order (first match wins):
 *  1. GPS              real pin inside a province polygon
 *  2. GPS_NEAR         real pin just off the coast (≤ NEAR_KM from a province)
 *  3. RECORD           DPWH record province, unless the office contradicts it
 *  4. OFFICE           province of an office that is ≥ 90% one province
 *  5. NAME             province named in the title (inside the office's region, if known)
 *  6. REGION_ONLY      region of an office that is ≥ 95% one region
 *  7. UNKNOWN
 *
 * Rows with locationQuality MANUAL were set by a person: callers must not
 * pass them through here (see shouldResolve).
 */
import type { LocationQuality } from '@prisma/client';
import { isPlaceholderCoords } from '@/lib/coords';
import { officeCode, type OfficeStats } from './office';

export const NEAR_KM = 10;
/** An office needs this many located projects before we trust its spread. */
export const MIN_OFFICE_SAMPLE = 20;
export const OFFICE_PROVINCE_SHARE = 0.9;
export const OFFICE_REGION_SHARE = 0.95;
/**
 * The record is overruled only when its province holds less than this share
 * of the office's located projects, i.e. the office practically never works
 * there ("Quezon City DEO" filed as Quezon province).
 */
export const RECORD_CONTRADICTION_SHARE = 0.01;
/** The old importer's catch-all province is trusted only when the office mostly works there. */
export const CATCH_ALL_MIN_SHARE = 0.5;

export interface AreaHit {
  provinceId: string | null;
  regionId: string | null;
}

export interface ResolveContext {
  provinceAt(lng: number, lat: number): AreaHit | null;
  provinceNear(lng: number, lat: number, maxKm: number): AreaHit | null;
  cityAt(lng: number, lat: number): string | null;
  /** Province named in a title; `allowed` narrows the candidates. */
  provinceFromTitle(title: string, allowed?: (provinceId: string) => boolean): string | null;
  offices: Map<string, OfficeStats>;
  regionOfProvince: Map<string, string>;
  catchAllProvinceId: string | null;
}

export interface ResolveInput {
  contractId: string;
  gpsLat: number | null;
  gpsLng: number | null;
  recordProvinceId: string | null;
  /** Project name; used only when nothing better is known. */
  title?: string | null;
}

export interface ResolvedLocation {
  provinceId: string | null;
  regionId: string | null;
  cityPsgc: string | null;
  quality: LocationQuality;
}

/** False for locations a person set by hand, which automated runs must keep. */
export const shouldResolve = (current: LocationQuality | null | undefined) => current !== 'MANUAL';

/** True when the quality means the coordinates are a real pin. */
export const isExactPin = (quality: LocationQuality | null | undefined) => quality === 'GPS' || quality === 'GPS_NEAR';

export function resolveLocation(input: ResolveInput, ctx: ResolveContext): ResolvedLocation {
  const fromProvince = (provinceId: string, quality: LocationQuality, cityPsgc: string | null = null): ResolvedLocation => ({
    provinceId,
    regionId: ctx.regionOfProvince.get(provinceId) ?? null,
    cityPsgc,
    quality,
  });
  const fromHit = (hit: AreaHit, quality: LocationQuality, cityPsgc: string | null): ResolvedLocation =>
    hit.provinceId ? fromProvince(hit.provinceId, quality, cityPsgc) : { provinceId: null, regionId: hit.regionId, cityPsgc, quality };

  const { gpsLat: lat, gpsLng: lng } = input;
  if (!isPlaceholderCoords(lat, lng)) {
    const inside = ctx.provinceAt(lng as number, lat as number);
    if (inside) return fromHit(inside, 'GPS', ctx.cityAt(lng as number, lat as number));
    const near = ctx.provinceNear(lng as number, lat as number, NEAR_KM);
    if (near) return fromHit(near, 'GPS_NEAR', null);
  }

  const code = officeCode(input.contractId);
  const stats = code ? ctx.offices.get(code) : undefined;
  const office = stats && stats.n >= MIN_OFFICE_SAMPLE ? stats : null;

  const record = input.recordProvinceId;
  if (record) {
    const isCatchAll = record === ctx.catchAllProvinceId;
    const share = office?.provinceShare.get(record) ?? 0;
    const trusted = office
      ? share >= (isCatchAll ? CATCH_ALL_MIN_SHARE : RECORD_CONTRADICTION_SHARE)
      : !isCatchAll;
    if (trusted) return fromProvince(record, 'RECORD');
  }

  if (office?.topProvince && office.topProvince.share >= OFFICE_PROVINCE_SHARE) {
    return fromProvince(office.topProvince.id, 'OFFICE');
  }
  const officeRegion = office?.topRegion && office.topRegion.share >= OFFICE_REGION_SHARE ? office.topRegion.id : null;
  if (input.title) {
    const named = ctx.provinceFromTitle(
      input.title,
      officeRegion ? (id) => ctx.regionOfProvince.get(id) === officeRegion : undefined
    );
    if (named) return fromProvince(named, 'NAME');
  }
  if (officeRegion) {
    return { provinceId: null, regionId: officeRegion, cityPsgc: null, quality: 'REGION_ONLY' };
  }
  return { provinceId: null, regionId: null, cityPsgc: null, quality: 'UNKNOWN' };
}
