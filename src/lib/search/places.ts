/**
 * Every region, province and city or town, for the search parser. Cities come
 * from AreaStats (written by each import), so only places with projects appear.
 */
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { STATS_TAG } from '@/lib/stats';
import { buildPlaceIndex, type Place, type PlaceIndex } from './parse';

const loadPlaces = unstable_cache(
  async (): Promise<Place[]> => {
    const [regions, provinces, cities] = await Promise.all([
      prisma.region.findMany({ select: { id: true, name: true } }),
      prisma.province.findMany({ select: { id: true, name: true, regionId: true } }),
      prisma.areaStats.findMany({ where: { level: 'CITY' }, select: { areaId: true, name: true, parentId: true } }),
    ]);
    return [
      ...regions.map((r): Place => ({ kind: 'region', id: r.id, name: r.name, parentId: null })),
      ...provinces.map((p): Place => ({ kind: 'province', id: p.id, name: p.name, parentId: p.regionId })),
      ...cities.map((c): Place => ({ kind: 'city', id: c.areaId, name: c.name, parentId: c.parentId })),
    ];
  },
  ['search-places-v1'],
  { tags: [STATS_TAG], revalidate: 24 * 60 * 60 },
);

let memo: { places: Place[]; index: PlaceIndex } | null = null;

export async function getPlaceIndex(): Promise<PlaceIndex> {
  const places = await loadPlaces();
  if (memo?.places !== places) memo = { places, index: buildPlaceIndex(places) };
  return memo.index;
}
