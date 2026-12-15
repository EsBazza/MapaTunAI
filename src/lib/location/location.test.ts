import { describe, expect, it } from 'vitest';
import { AreaIndex } from './polygons';
import { polygonTarget, psgc10 } from './names';
import { buildOfficeIndex, officeCode, type OfficeStats } from './office';
import { TitleMatcher, buildTitlePhrases, normTitle } from './title';
import { resolveLocation, shouldResolve, type ResolveContext } from './resolve';
import { acceptsLocationProposals, isExactPinQuality, locationNote, projectLocation } from './display';
import type { LocationQuality } from '@prisma/client';
import { PLACEHOLDER_COORDS } from '@/lib/coords';

// ── polygons ────────────────────────────────────────────────────────────────
describe('AreaIndex', () => {
  // 1°×1° square at (120..121, 10..11) with a hole at (120.4..120.6, 10.4..10.6)
  const square = {
    type: 'Polygon' as const,
    coordinates: [
      [[120, 10], [121, 10], [121, 11], [120, 11], [120, 10]],
      [[120.4, 10.4], [120.6, 10.4], [120.6, 10.6], [120.4, 10.6], [120.4, 10.4]],
    ] as [number, number][][],
  };
  const index = new AreaIndex([{ geometry: square, value: 'A' }]);

  it('finds a point inside', () => expect(index.at(120.2, 10.2)).toBe('A'));
  it('respects holes', () => expect(index.at(120.5, 10.5)).toBeNull());
  it('returns null outside instead of guessing', () => expect(index.at(122, 10.5)).toBeNull());
  it('finds the nearest area within the distance', () => {
    const hit = index.nearest(121.05, 10.5, 10); // ~5.5 km east of the edge
    expect(hit?.value).toBe('A');
    expect(hit!.km).toBeGreaterThan(4);
    expect(hit!.km).toBeLessThan(7);
  });
  it('ignores areas beyond the distance', () => expect(index.nearest(121.2, 10.5, 10)).toBeNull());
});

// ── names ───────────────────────────────────────────────────────────────────
describe('polygonTarget', () => {
  it('merges the NCR districts into Metropolitan Manila', () => {
    expect(polygonTarget({ name: 'NCR, Second District (Not a Province)', adm1_psgc: 1300000000 })).toEqual({
      provinceName: 'Metropolitan Manila',
      regionPsgc: '1300000000',
    });
  });
  it('files the City of Isabela under Basilan', () => {
    expect(polygonTarget({ name: 'City of Isabela (Not a Province)', adm1_psgc: 900000000 }).provinceName).toBe('Basilan');
  });
  it('keeps the BARMM Special Geographic Area as region only', () => {
    expect(polygonTarget({ name: null, adm1_psgc: 1900000000, adm2_psgc: 1909900000 })).toEqual({
      provinceName: null,
      regionPsgc: '1900000000',
    });
  });
  it('maps renamed provinces', () => expect(polygonTarget({ name: 'Compostela Valley' }).provinceName).toBe('Davao de Oro'));
  it('passes other names through', () => expect(polygonTarget({ name: 'Cebu', adm1_psgc: 700000000 }).provinceName).toBe('Cebu'));
  it('pads PSGC codes to 10 digits', () => expect(psgc10(102800000)).toBe('0102800000'));
});

// ── title ───────────────────────────────────────────────────────────────────
describe('TitleMatcher', () => {
  const provinces = ['Quezon', 'Metropolitan Manila', 'Isabela', 'Negros Occidental', 'Basilan', 'Cotabato', 'South Cotabato', 'Davao del Sur', 'Rizal', 'Lanao del Sur', 'Cagayan', 'Misamis Oriental'].map(
    (name) => ({ id: name.toLowerCase().replace(/ /g, '-'), name })
  );
  const m = new TitleMatcher(
    buildTitlePhrases({
      provinces,
      cities: [
        { name: 'City of Lamitan', provinceId: 'basilan' },
        { name: 'City of San Carlos', provinceId: 'negros-occidental' },
        { name: 'City of San Carlos', provinceId: 'quezon' }, // shared name → ignored
      ],
    })
  );

  it.each([
    ['DAVAO CITY BYPASS CONSTRUCTION PROJECT, PACKAGE I-1, DAVAO CITY', 'davao-del-sur'],
    ['CONSTRUCTION OF MULTI-PURPOSE BUILDING, BRGY. POBLACION 1, TAMPARAN, LANAO DEL SUR', 'lanao-del-sur'],
    ['DRAINAGE ALONG EDSA, QUEZON CITY', 'metropolitan-manila'], // longer phrase beats "QUEZON"
    ['FMR, BRGY. X, ISABELA, NEGROS OCCIDENTAL', 'negros-occidental'], // last mention wins
    ['ROAD, KORONADAL, SOUTH COTABATO', 'south-cotabato'], // not "COTABATO"
    ['CONCRETING OF ROAD, LAMITAN CITY', 'basilan'], // city from polygons
    ['FLOOD CONTROL, CAGAYAN DE ORO', 'misamis-oriental'], // not "CAGAYAN"
    ['REPAIR OF MANUEL L. QUEZON ELEMENTARY SCHOOL', null], // a person, not the province
    ['WIDENING OF RIZAL AVENUE', null], // a street
    ['SCHOOL BUILDING, SAN CARLOS CITY', null], // ambiguous city name
    ['ASSET PRESERVATION OF NATIONAL ROADS', null],
  ])('%s → %s', (title, expected) => expect(m.match(title)).toBe(expected));

  it('respects the allowed filter', () => {
    expect(m.match('ISABELA, NEGROS OCCIDENTAL', (id) => id === 'isabela')).toBe('isabela');
  });

  it('normalizes accents and punctuation', () => expect(normTitle('Parañaque-City')).toBe(' PARANAQUE CITY '));
});

// ── office ──────────────────────────────────────────────────────────────────
describe('officeCode', () => {
  it.each([
    ['24CD0103', 'CD'],
    ['18Z00004', 'Z'],
    ['23K00123', 'K'],
    [' 16aa0185 ', 'AA'],
    ['ABC', null],
    ['', null],
  ])('%s → %s', (id, code) => expect(officeCode(id)).toBe(code));
});

describe('buildOfficeIndex', () => {
  it('turns PSGC counts into id shares and finds the top province', () => {
    const index = buildOfficeIndex(
      { generatedAt: '', offices: { AA: { n: 100, provinces: { '012800000': 95, '012900000': 5 }, regions: { '0100000000': 100 } } } },
      new Map([['012800000', 'p-in'], ['012900000', 'p-is']]),
      new Map([['0100000000', 'r-1']])
    );
    const aa = index.get('AA')!;
    expect(aa.topProvince).toEqual({ id: 'p-in', share: 0.95 });
    expect(aa.provinceShare.get('p-is')).toBeCloseTo(0.05);
    expect(aa.topRegion).toEqual({ id: 'r-1', share: 1 });
  });
});

// ── resolve ─────────────────────────────────────────────────────────────────
function office(n: number, provinces: Record<string, number>, regions: Record<string, number>): OfficeStats {
  const toMap = (o: Record<string, number>) => new Map(Object.entries(o));
  const topOf = (o: Record<string, number>) => {
    const [id, share] = Object.entries(o).sort((a, b) => b[1] - a[1])[0] ?? [];
    return id ? { id, share } : null;
  };
  return { n, provinceShare: toMap(provinces), regionShare: toMap(regions), topProvince: topOf(provinces), topRegion: topOf(regions) };
}

function makeCtx(overrides: Partial<ResolveContext> = {}): ResolveContext {
  return {
    provinceAt: (lng) => (lng > 123 && lng < 124 ? { provinceId: 'cebu', regionId: null } : null),
    provinceNear: (lng) => (lng >= 124 && lng < 124.05 ? { provinceId: 'cebu', regionId: null } : null),
    cityAt: () => '0702217000',
    provinceFromTitle: (title, allowed) => {
      const hits = [['DAVAO CITY', 'davaodelsur'], ['CAVITE', 'cavite'], ['BOHOL', 'bohol']].filter(([p]) => title.includes(p));
      const ok = hits.map(([, id]) => id).filter((id) => !allowed || allowed(id));
      return ok[ok.length - 1] ?? null;
    },
    offices: new Map([
      ['HD', office(500, { cebu: 0.98, bohol: 0.02 }, { r7: 1 })], // pure Cebu district office
      ['OC', office(500, { mm: 1 }, { ncr: 1 })], // Metro Manila office
      ['D', office(500, { cavite: 0.3, laguna: 0.3, batangas: 0.4 }, { r4a: 0.99, ncr: 0.01 })], // regional office
      ['Q', office(5, { cebu: 1 }, { r7: 1 })], // too few located projects
      ['AA', office(500, { ilocosnorte: 1 }, { r1: 1 })],
    ]),
    regionOfProvince: new Map([
      ['cebu', 'r7'],
      ['bohol', 'r7'],
      ['mm', 'ncr'],
      ['quezon', 'r4a'],
      ['ilocosnorte', 'r1'],
      ['davaooccidental', 'r11'],
      ['davaodelsur', 'r11'],
      ['cavite', 'r4a'],
    ]),
    catchAllProvinceId: 'ilocosnorte',
    ...overrides,
  };
}

const PH = { gpsLat: PLACEHOLDER_COORDS.lat, gpsLng: PLACEHOLDER_COORDS.lng };

describe('resolveLocation', () => {
  const ctx = makeCtx();

  it('uses a real pin inside a province (GPS), with its city', () => {
    expect(resolveLocation({ contractId: '24OC0001', gpsLat: 10.3, gpsLng: 123.9, recordProvinceId: 'mm' }, ctx)).toEqual({
      provinceId: 'cebu',
      regionId: 'r7',
      cityPsgc: '0702217000',
      quality: 'GPS',
    });
  });

  it('snaps a pin just off the coast (GPS_NEAR), without a city', () => {
    expect(resolveLocation({ contractId: '24HD0001', gpsLat: 10.3, gpsLng: 124.01, recordProvinceId: null }, ctx)).toMatchObject({
      provinceId: 'cebu',
      cityPsgc: null,
      quality: 'GPS_NEAR',
    });
  });

  it('keeps region-only polygons (e.g. the BARMM Special Geographic Area)', () => {
    const sga = makeCtx({ provinceAt: () => ({ provinceId: null, regionId: 'barmm' }) });
    expect(resolveLocation({ contractId: '24MD0001', gpsLat: 7.1, gpsLng: 124.6, recordProvinceId: 'cebu' }, sga)).toMatchObject({
      provinceId: null,
      regionId: 'barmm',
      quality: 'GPS',
    });
  });

  it('a pin far from any province falls through to the record', () => {
    expect(resolveLocation({ contractId: '24HD0001', gpsLat: 10.3, gpsLng: 126, recordProvinceId: 'cebu' }, ctx).quality).toBe('RECORD');
  });

  it('trusts the record when the office agrees (RECORD)', () => {
    expect(resolveLocation({ contractId: '24HD0001', ...PH, recordProvinceId: 'cebu' }, ctx)).toMatchObject({ provinceId: 'cebu', regionId: 'r7', quality: 'RECORD' });
  });

  it('trusts the record when it is a small but real part of the office (≥1%)', () => {
    expect(resolveLocation({ contractId: '24HD0001', ...PH, recordProvinceId: 'bohol' }, ctx)).toMatchObject({ provinceId: 'bohol', quality: 'RECORD' });
  });

  it('overrules a record the office never works in ("Quezon City DEO" → Quezon) with the office (OFFICE)', () => {
    expect(resolveLocation({ contractId: '16OC0005', ...PH, recordProvinceId: 'quezon' }, ctx)).toMatchObject({ provinceId: 'mm', regionId: 'ncr', quality: 'OFFICE' });
  });

  it('ignores the catch-all province unless the office mostly works there', () => {
    expect(resolveLocation({ contractId: '16OC0005', ...PH, recordProvinceId: 'ilocosnorte' }, ctx)).toMatchObject({ provinceId: 'mm', quality: 'OFFICE' });
    expect(resolveLocation({ contractId: '16AA0185', ...PH, recordProvinceId: 'ilocosnorte' }, ctx)).toMatchObject({ provinceId: 'ilocosnorte', quality: 'RECORD' });
    expect(resolveLocation({ contractId: '', ...PH, recordProvinceId: 'ilocosnorte' }, ctx).quality).toBe('UNKNOWN');
  });

  it('trusts a non-catch-all record when there is no usable office', () => {
    expect(resolveLocation({ contractId: '24Z00001', ...PH, recordProvinceId: 'davaooccidental' }, ctx)).toMatchObject({ provinceId: 'davaooccidental', quality: 'RECORD' });
    // An office with too few located projects counts as no office.
    expect(resolveLocation({ contractId: '24Q00001', ...PH, recordProvinceId: 'bohol' }, ctx)).toMatchObject({ provinceId: 'bohol', quality: 'RECORD' });
  });

  it('falls back to the region of a regional office (REGION_ONLY)', () => {
    expect(resolveLocation({ contractId: '24D00279', ...PH, recordProvinceId: 'ilocosnorte' }, ctx)).toEqual({
      provinceId: null,
      regionId: 'r4a',
      cityPsgc: null,
      quality: 'REGION_ONLY',
    });
  });

  it('uses the province named in the title when nothing better is known (NAME)', () => {
    // Central office (Z) + catch-all record: the Davao City Bypass.
    expect(
      resolveLocation({ contractId: '18Z00004', ...PH, recordProvinceId: 'ilocosnorte', title: 'DAVAO CITY BYPASS, PACKAGE I-1, DAVAO CITY' }, ctx)
    ).toMatchObject({ provinceId: 'davaodelsur', regionId: 'r11', quality: 'NAME' });
  });

  it('keeps title matches inside the office region', () => {
    // Regional office D is CALABARZON: Cavite counts, Bohol does not.
    expect(resolveLocation({ contractId: '24D00001', ...PH, recordProvinceId: null, title: 'ROAD, CAVITE' }, ctx)).toMatchObject({ provinceId: 'cavite', quality: 'NAME' });
    expect(resolveLocation({ contractId: '24D00001', ...PH, recordProvinceId: null, title: 'ROAD, BOHOL' }, ctx).quality).toBe('REGION_ONLY');
  });

  it('prefers the office over the title', () => {
    expect(resolveLocation({ contractId: '16OC0005', ...PH, recordProvinceId: null, title: 'BOHOL' }, ctx)).toMatchObject({ provinceId: 'mm', quality: 'OFFICE' });
  });

  it('gives up honestly (UNKNOWN)', () => {
    expect(resolveLocation({ contractId: '24Q00001', ...PH, recordProvinceId: null }, ctx).quality).toBe('UNKNOWN');
  });
});

describe('helpers', () => {
  it('an exact pin is GPS, GPS_NEAR, a hand-checked MANUAL location or a CROWD fix', () => {
    expect(isExactPinQuality('GPS')).toBe(true);
    expect(isExactPinQuality('CROWD')).toBe(true);
    expect(isExactPinQuality('GPS_NEAR')).toBe(true);
    expect(isExactPinQuality('MANUAL')).toBe(true);
    expect(isExactPinQuality('RECORD')).toBe(false);
    expect(isExactPinQuality('REGION_ONLY')).toBe(false);
    expect(isExactPinQuality(null)).toBe(false);
  });
  it('labels say how sure the location is', () => {
    const p = (quality: LocationQuality, province: string | null, region: string | null) =>
      projectLocation({
        locationQuality: quality,
        resolvedProvince: province ? { name: province } : null,
        resolvedRegion: region ? { name: region } : null,
      });
    expect(p('GPS', 'Batangas', 'Region IV-A (CALABARZON)').label).toBe('Batangas');
    expect(p('OFFICE', 'Batangas', 'Region IV-A (CALABARZON)').label).toBe('Batangas · approximate');
    expect(p('REGION_ONLY', null, 'Region IV-A (CALABARZON)').label).toBe('CALABARZON · province not confirmed');
    expect(p('UNKNOWN', null, null).label).toBe('Location not confirmed');
    expect(locationNote('GPS')).toBeNull();
    expect(locationNote('RECORD')).toMatch(/DPWH record/);
  });
  it('shouldResolve skips locations people set', () => {
    expect(shouldResolve('MANUAL')).toBe(false);
    expect(shouldResolve('CROWD')).toBe(false);
    expect(shouldResolve('UNKNOWN')).toBe(true);
  });
  it('visitors can place pins on unpinned and crowd-fixed projects only', () => {
    expect(acceptsLocationProposals('RECORD')).toBe(true);
    expect(acceptsLocationProposals('UNKNOWN')).toBe(true);
    expect(acceptsLocationProposals('CROWD')).toBe(true);
    expect(acceptsLocationProposals('GPS')).toBe(false);
    expect(acceptsLocationProposals('MANUAL')).toBe(false);
  });
});
