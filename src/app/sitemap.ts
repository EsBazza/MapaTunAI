import type { MetadataRoute } from 'next';
import { getAreaTree } from '@/lib/areas';
import { areaPath } from '@/lib/areas/slug';
import { localize } from '@/i18n/config';

// Area names change only with an import; the sync's revalidate covers the rest.
export const revalidate = 86400;

/** Vercel sets this on every deployment; local builds fall back to localhost. */
const BASE = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'http://localhost:3000';

/** One entry per page in English, with its Filipino twin as an alternate (and the other way round). */
function both(path: string): MetadataRoute.Sitemap {
  const languages = { en: BASE + localize('en', path), fil: BASE + localize('fil', path) };
  return [
    { url: languages.en, alternates: { languages } },
    { url: languages.fil, alternates: { languages } },
  ];
}

/**
 * The pages people search for: the main pages and every area report card.
 * Project and contractor pages are reached from these (and are too many for one file).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ['/', '/map', '/search', '/areas', '/contractors', '/data'];
  const tree = await getAreaTree().catch(() => null);
  const areas: string[] = [];
  if (tree) {
    const region = new Map(tree.regions.map((r) => [r.id, r]));
    const province = new Map(tree.provinces.map((p) => [p.id, p]));
    for (const r of tree.regions) if (r.projects > 0) areas.push(areaPath(r.name));
    for (const p of tree.provinces) {
      const r = p.parentId ? region.get(p.parentId) : undefined;
      if (r && p.projects > 0) areas.push(areaPath(r.name, p.name));
    }
    for (const c of tree.cities) {
      const p = c.parentId ? province.get(c.parentId) : undefined;
      const r = p?.parentId ? region.get(p.parentId) : undefined;
      if (p && r && c.projects > 0) areas.push(areaPath(r.name, p.name, c.name));
    }
  }
  return [...pages, ...areas].flatMap(both);
}
