/**
 * Web addresses for area report cards: /areas/central-luzon/bulacan/city-of-malolos.
 * Built from names alone, so any page (server or browser) can link to an area
 * without a lookup. Unusual spellings ("CALABARZON (Region IV-A)", "Compostela
 * Valley") still arrive at the right card: the area pages resolve them and
 * redirect to the address made here.
 */
import { shortRegion } from '@/lib/location/display';

/** "Doña Remedios Trinidad" → "dona-remedios-trinidad". */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "Region III (Central Luzon)" → "central-luzon"; "National Capital Region (NCR)" → "ncr". */
export const regionSlug = (name: string) => slugify(shortRegion(name));

/** The report card for a region, or a province or city or town inside it. */
export function areaPath(region: string, province?: string | null, city?: string | null): string {
  let path = `/areas/${regionSlug(region)}`;
  if (province) path += `/${slugify(province)}`;
  if (province && city) path += `/${slugify(city)}`;
  return path;
}
