/**
 * Finding an area from a URL, and the names around it. Pure (no database), so
 * the area pages, links and tests share it; src/lib/areas loads the tree.
 */
import { normName, provinceKeys, regionKey } from '@/app/[lang]/map/lib/boundaries';
import { shortRegion } from '@/lib/location/display';
import { areaPath, slugify } from './slug';

export type AreaLevel = 'REGION' | 'PROVINCE' | 'CITY';

export interface AreaNode {
  level: AreaLevel;
  /** Region.id, Province.id, or the city's 10-digit PSGC */
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  projects: number;
  flagged: number;
  budgetPHP: number;
}

export interface AreaTree {
  country: { projects: number; flagged: number; budgetPHP: number } | null;
  regions: AreaNode[];
  provinces: AreaNode[];
  cities: AreaNode[];
}

export const byProjects = (a: AreaNode, b: AreaNode) => b.projects - a.projects || a.name.localeCompare(b.name);

export const childrenOf = (tree: AreaTree, node: AreaNode): AreaNode[] =>
  node.level === 'REGION'
    ? tree.provinces.filter((p) => p.parentId === node.id)
    : node.level === 'PROVINCE'
      ? tree.cities.filter((c) => c.parentId === node.id)
      : [];

/** Region, then province, then city: the path down to an area. */
export type AreaChain = [AreaNode] | [AreaNode, AreaNode] | [AreaNode, AreaNode, AreaNode];

export const LEVEL_LABEL = { REGION: 'Region', PROVINCE: 'Province', CITY: 'City or town' } as const;

/** "Province in Central Luzon", "City or town in Bulacan". */
export function levelLine(chain: AreaChain): string {
  const node = chain[chain.length - 1];
  const parent = chain[chain.length - 2];
  if (!parent) return LEVEL_LABEL.REGION;
  return `${LEVEL_LABEL[node.level]} in ${parent.level === 'REGION' ? shortRegion(parent.name) : parent.name}`;
}

export const chainPath = (chain: AreaChain) => areaPath(chain[0].name, chain[1]?.name, chain[2]?.name);

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

const words = (segment: string) => decode(segment).replace(/-/g, ' ');

function findRegion(tree: AreaTree, segment: string): AreaNode | undefined {
  const raw = decode(segment);
  const exact = tree.regions.find((r) => r.slug === raw);
  if (exact) return exact;
  const keys = new Set([regionKey(raw), regionKey(words(segment)), regionKey(slugify(raw).replace(/-/g, ' '))]);
  return tree.regions.find((r) => keys.has(regionKey(r.name)) || r.slug === slugify(raw));
}

const NCR_NAMES = new Set(['metropolitanmanila', 'metromanila', 'ncr', 'nationalcapitalregion']);

function findProvince(list: AreaNode[], segment: string): AreaNode | undefined {
  const raw = decode(segment);
  const exact = list.find((p) => p.slug === raw || p.slug === slugify(raw));
  if (exact) return exact;
  const keys = new Set([...provinceKeys(raw), ...provinceKeys(words(segment))]);
  const ncr = [...keys].some((k) => NCR_NAMES.has(k));
  return list.find((p) => keys.has(normName(p.name)) || (ncr && NCR_NAMES.has(normName(p.name))));
}

function findCity(list: AreaNode[], segment: string): AreaNode | undefined {
  const raw = decode(segment);
  const exact = list.find((c) => c.slug === raw || c.slug === slugify(raw));
  if (exact) return exact;
  const key = normName(words(segment));
  return key ? list.find((c) => normName(c.name) === key) : undefined;
}

/**
 * Finds the area a URL names. Accepts the canonical slugs and the other ways
 * names are written on the site; `canonical` is false when the page should
 * redirect to chainPath(chain).
 */
export function resolveArea(tree: AreaTree, segments: string[]): { chain: AreaChain; canonical: boolean } | null {
  const [r, p, c] = segments;
  let region = findRegion(tree, r);
  let province: AreaNode | undefined;
  if (p !== undefined) {
    province = findProvince(region ? childrenOf(tree, region) : [], p);
    // The region in the URL may be wrong or written another way: the province name is unique.
    if (!province) {
      province = findProvince(tree.provinces, p);
      region = province ? tree.regions.find((x) => x.id === province!.parentId) : undefined;
    }
    if (!province || !region) return null;
  }
  if (!region) return null;
  let city: AreaNode | undefined;
  if (c !== undefined) {
    city = findCity(childrenOf(tree, province!), c);
    if (!city) return null;
  }
  const chain = (province ? (city ? [region, province, city] : [region, province]) : [region]) as AreaChain;
  const canonical = segments.every((s, i) => s === chain[i].slug);
  return { chain, canonical };
}
