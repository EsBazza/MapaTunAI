import { describe, expect, it } from 'vitest';
import { chainPath, levelLine, resolveArea, type AreaNode, type AreaTree } from './resolve';
import { areaPath, regionSlug, slugify } from './slug';

function node(level: AreaNode['level'], id: string, name: string, parentId: string | null): AreaNode {
  return {
    level,
    id,
    name,
    slug: level === 'REGION' ? regionSlug(name) : slugify(name),
    parentId,
    projects: 1,
    flagged: 0,
    budgetPHP: 0,
  };
}

const tree: AreaTree = {
  country: null,
  regions: [
    node('REGION', 'r3', 'Region III (Central Luzon)', null),
    node('REGION', 'r4a', 'Region IV-A (CALABARZON)', null),
    node('REGION', 'r4b', 'MIMAROPA Region', null),
    node('REGION', 'r5', 'Region V (Bicol Region)', null),
    node('REGION', 'r11', 'Region XI (Davao Region)', null),
    node('REGION', 'ncr', 'National Capital Region (NCR)', null),
  ],
  provinces: [
    node('PROVINCE', 'bul', 'Bulacan', 'r3'),
    node('PROVINCE', 'bat', 'Batangas', 'r4a'),
    node('PROVINCE', 'pal', 'Palawan', 'r4b'),
    node('PROVINCE', 'alb', 'Albay', 'r5'),
    node('PROVINCE', 'ddo', 'Davao de Oro', 'r11'),
    node('PROVINCE', 'mm', 'Metropolitan Manila', 'ncr'),
  ],
  cities: [
    node('CITY', '0301410000', 'City of Malolos', 'bul'),
    node('CITY', '0301418000', 'Doña Remedios Trinidad', 'bul'),
    node('CITY', '1381300000', 'Quezon City', 'mm'),
  ],
};

const path = (...s: string[]) => {
  const found = resolveArea(tree, s);
  return found && { path: chainPath(found.chain), canonical: found.canonical };
};

describe('area slugs', () => {
  it('names regions by their short name', () => {
    expect(regionSlug('Region III (Central Luzon)')).toBe('central-luzon');
    expect(regionSlug('National Capital Region (NCR)')).toBe('ncr');
    expect(regionSlug('MIMAROPA Region')).toBe('mimaropa-region');
  });
  it('drops accents and punctuation', () => {
    expect(slugify('Doña Remedios Trinidad')).toBe('dona-remedios-trinidad');
    expect(slugify('Sergio Osmeña Sr.')).toBe('sergio-osmena-sr');
  });
  it('builds the address down to a city', () => {
    expect(areaPath('Region III (Central Luzon)', 'Bulacan', 'City of Malolos')).toBe('/areas/central-luzon/bulacan/city-of-malolos');
    expect(areaPath('Region III (Central Luzon)', null, 'City of Malolos')).toBe('/areas/central-luzon');
  });
});

describe('resolveArea', () => {
  it('finds canonical addresses', () => {
    expect(path('central-luzon')).toEqual({ path: '/areas/central-luzon', canonical: true });
    expect(path('central-luzon', 'bulacan', 'city-of-malolos')).toEqual({
      path: '/areas/central-luzon/bulacan/city-of-malolos',
      canonical: true,
    });
    expect(path('central-luzon', 'bulacan', 'dona-remedios-trinidad')?.canonical).toBe(true);
  });

  it('accepts the map’s older region names and redirects', () => {
    // The map lists "CALABARZON (Region IV-A)" and "Bicol Region (Region V)".
    expect(path(regionSlug('CALABARZON (Region IV-A)'), 'batangas')).toEqual({ path: '/areas/calabarzon/batangas', canonical: false });
    expect(path(regionSlug('Bicol Region (Region V)'), 'albay')?.path).toBe('/areas/bicol-region/albay');
    expect(path('Region III (Central Luzon)')?.path).toBe('/areas/central-luzon');
    expect(path('mimaropa')?.path).toBe('/areas/mimaropa-region');
  });

  it('accepts old province names and a wrong region', () => {
    expect(path('davao-region', 'compostela-valley')?.path).toBe('/areas/davao-region/davao-de-oro');
    expect(path('ncr', 'metro-manila', 'quezon-city')?.path).toBe('/areas/ncr/metropolitan-manila/quezon-city');
    // A province is unique nationally, so a link with the wrong region still lands.
    expect(path('calabarzon', 'bulacan')?.path).toBe('/areas/central-luzon/bulacan');
  });

  it('matches city names written another way', () => {
    expect(path('central-luzon', 'bulacan', 'malolos')?.path).toBe('/areas/central-luzon/bulacan/city-of-malolos');
    expect(path('central-luzon', 'bulacan', 'Doña Remedios Trinidad')?.path).toBe(
      '/areas/central-luzon/bulacan/dona-remedios-trinidad',
    );
  });

  it('returns null for unknown places', () => {
    expect(path('atlantis')).toBeNull();
    expect(path('central-luzon', 'atlantis')).toBeNull();
    expect(path('central-luzon', 'bulacan', 'quezon-city')).toBeNull();
  });

  it('describes each level', () => {
    const found = resolveArea(tree, ['central-luzon', 'bulacan', 'city-of-malolos'])!;
    expect(levelLine(found.chain)).toBe('City or town in Bulacan');
    expect(levelLine(resolveArea(tree, ['central-luzon', 'bulacan'])!.chain)).toBe('Province in Central Luzon');
  });
});
