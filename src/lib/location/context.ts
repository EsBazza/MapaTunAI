/**
 * Builds the lookups the resolver needs: province and city polygons, DB
 * province/region ids, and the office table. Server-only (reads files).
 *
 * The polygon files are listed in next.config.ts outputFileTracingIncludes for
 * the routes that ingest projects, so they ship with those functions.
 */
import fs from 'fs';
import path from 'path';
import type { PrismaClient } from '@prisma/client';
import type { AreaGeometry } from '@/lib/geo-bounds';
import { AreaIndex } from './polygons';
import { normName, polygonTarget, psgc10, type ProvinceFeatureProps } from './names';
import { buildOfficeIndex, type OfficeTableFile } from './office';
import { TitleMatcher, buildTitlePhrases } from './title';
import { resolveLocation, type AreaHit, type ResolveContext, type ResolveInput, type ResolvedLocation } from './resolve';
import officeTableJson from './office-table.json';

export const PROVINCE_POLYGONS_FILE = 'public/geo/provinces.json';
export const CITY_POLYGONS_FILE = 'public/geo/municities.json';
/** The original importer filed every project it could not place here. */
export const CATCH_ALL_PROVINCE = 'Ilocos Norte';

interface Feature<P> {
  properties: P;
  geometry: AreaGeometry;
}

export interface LocationTables {
  provinces: Array<{ id: string; name: string; psgcCode: string; regionId: string }>;
  regions: Array<{ id: string; name: string; psgcCode: string }>;
  provinceFeatures: Array<Feature<ProvinceFeatureProps>>;
  cityFeatures?: Array<Feature<{ psgcCode?: number | string | null; name?: string | null; provincePsgc?: number | string | null }>>;
  officeTable?: OfficeTableFile;
}

export interface LocationContext extends ResolveContext {
  provinceIdByPsgc: Map<string, string>;
  regionIdByPsgc: Map<string, string>;
  provincePsgcById: Map<string, string>;
  regionPsgcById: Map<string, string>;
  resolve(input: ResolveInput): ResolvedLocation;
}

export function createLocationContext(tables: LocationTables): LocationContext {
  const provinceIdByName = new Map(tables.provinces.map((p) => [normName(p.name), p.id]));
  const regionIdByPsgc = new Map(tables.regions.map((r) => [r.psgcCode, r.id]));
  const provinceIdByPsgc = new Map(tables.provinces.map((p) => [p.psgcCode, p.id]));
  const regionOfProvince = new Map(tables.provinces.map((p) => [p.id, p.regionId]));

  const unmapped: string[] = [];
  /** 2023 PSGC province code (as used by municities.json) → DB province id */
  const provinceIdByAdm2 = new Map<string, string>();
  const provinceAreas = new AreaIndex<AreaHit>(
    tables.provinceFeatures.map((f) => {
      const target = polygonTarget(f.properties);
      const provinceId = target.provinceName ? provinceIdByName.get(normName(target.provinceName)) ?? null : null;
      const regionId = provinceId ? regionOfProvince.get(provinceId) ?? null : regionIdByPsgc.get(target.regionPsgc) ?? null;
      if ((target.provinceName && !provinceId) || !regionId) unmapped.push(String(f.properties.name ?? f.properties.adm2_psgc));
      if (provinceId) provinceIdByAdm2.set(psgc10(f.properties.adm2_psgc), provinceId);
      return { geometry: f.geometry, value: { provinceId, regionId } };
    })
  );
  // A polygon we cannot place would silently drop projects: fail loudly instead.
  if (unmapped.length) throw new Error(`Province polygons with no DB province/region: ${unmapped.join(', ')}`);

  const cityAreas = new AreaIndex<string>(
    (tables.cityFeatures ?? [])
      .filter((f) => f.properties?.psgcCode)
      .map((f) => ({ geometry: f.geometry, value: psgc10(f.properties.psgcCode) }))
  );

  const titles = new TitleMatcher(
    buildTitlePhrases({
      provinces: tables.provinces,
      cities: (tables.cityFeatures ?? []).map((f) => ({
        name: String(f.properties?.name ?? ''),
        provinceId: provinceIdByAdm2.get(psgc10(f.properties?.provincePsgc)) ?? null,
      })),
    })
  );

  const officeTable = tables.officeTable ?? (officeTableJson as OfficeTableFile);
  const ctx: LocationContext = {
    provinceAt: (lng, lat) => provinceAreas.at(lng, lat),
    provinceNear: (lng, lat, km) => provinceAreas.nearest(lng, lat, km)?.value ?? null,
    cityAt: (lng, lat) => (cityAreas.size ? cityAreas.at(lng, lat) : null),
    provinceFromTitle: (title, allowed) => titles.match(title, allowed),
    offices: buildOfficeIndex(officeTable, provinceIdByPsgc, regionIdByPsgc),
    regionOfProvince,
    catchAllProvinceId: provinceIdByName.get(normName(CATCH_ALL_PROVINCE)) ?? null,
    provinceIdByPsgc,
    regionIdByPsgc,
    provincePsgcById: new Map(tables.provinces.map((p) => [p.id, p.psgcCode])),
    regionPsgcById: new Map(tables.regions.map((r) => [r.id, r.psgcCode])),
    resolve: (input) => resolveLocation(input, ctx),
  };
  return ctx;
}

function readFeatures<P>(relativePath: string): Array<Feature<P>> {
  // Not traced: the two polygon files are listed in next.config.ts (outputFileTracingIncludes).
  const file = path.join(/* turbopackIgnore: true */ process.cwd(), relativePath);
  return (JSON.parse(fs.readFileSync(file, 'utf8')) as { features: Array<Feature<P>> }).features;
}

/** Loads everything from the DB and disk. Takes a second or two; call once per run. */
export async function loadLocationContext(
  db: Pick<PrismaClient, 'province' | 'region'>,
  options: { officeTable?: OfficeTableFile; withCities?: boolean } = {}
): Promise<LocationContext> {
  const [provinces, regions] = await Promise.all([
    db.province.findMany({ select: { id: true, name: true, psgcCode: true, regionId: true } }),
    db.region.findMany({ select: { id: true, name: true, psgcCode: true } }),
  ]);
  return createLocationContext({
    provinces,
    regions,
    provinceFeatures: readFeatures<ProvinceFeatureProps>(PROVINCE_POLYGONS_FILE),
    cityFeatures: options.withCities === false ? [] : readFeatures(CITY_POLYGONS_FILE),
    officeTable: options.officeTable,
  });
}
