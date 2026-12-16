import { describe, expect, it } from 'vitest';
import { buildPlaceIndex, parseQuery, type Place, type Term } from './parse';
import { parsedWhere } from './where';

const PLACES: Place[] = [
  { kind: 'region', id: 'r3', name: 'Region III (Central Luzon)', parentId: null },
  { kind: 'region', id: 'r4a', name: 'Region IV-A (CALABARZON)', parentId: null },
  { kind: 'region', id: 'r7', name: 'Region VII (Central Visayas)', parentId: null },
  { kind: 'region', id: 'ncr', name: 'National Capital Region (NCR)', parentId: null },
  { kind: 'region', id: 'mim', name: 'MIMAROPA Region', parentId: null },
  { kind: 'province', id: 'cebu', name: 'Cebu', parentId: 'r7' },
  { kind: 'province', id: 'bul', name: 'Bulacan', parentId: 'r3' },
  { kind: 'province', id: 'bat', name: 'Batangas', parentId: 'r4a' },
  { kind: 'province', id: 'tawi', name: 'Tawi-Tawi', parentId: 'barmm' },
  { kind: 'province', id: 'mm', name: 'Metropolitan Manila', parentId: 'ncr' },
  { kind: 'city', id: '0702217000', name: 'Cebu City', parentId: 'cebu' },
  { kind: 'city', id: '0301410000', name: 'City of Malolos', parentId: 'bul' },
  { kind: 'city', id: '0301405000', name: 'Bulacan', parentId: 'bul' },
  { kind: 'city', id: '0401026000', name: 'San Jose', parentId: 'bat' },
  { kind: 'city', id: '1705111000', name: 'San Jose', parentId: 'other' },
  { kind: 'city', id: '0403403000', name: 'City of Biñan', parentId: 'lag' },
  { kind: 'city', id: '1380600000', name: 'City of Manila', parentId: 'mm' },
];
const index = buildPlaceIndex(PLACES);
const parse = (q: string) => parseQuery(q, index);
const labels = (q: string) => parse(q).terms.map((t) => t.label);
const term = (q: string, kind: Term['kind']) => parse(q).terms.find((t) => t.kind === kind);

describe('parseQuery', () => {
  it('reads kind of work and place, English and Filipino', () => {
    expect(labels('bridge cebu')).toEqual(['Bridges', 'Cebu (province)']);
    expect(labels('tulay sa cebu')).toEqual(['Bridges', 'Cebu (province)']);
    expect(labels('flood control bulacan')).toEqual(['Flood control', 'Bulacan (province)']);
    expect(labels('baha bulacan')).toEqual(['Flood control', 'Bulacan (province)']);
    expect(parse('tulay sa cebu').text).toEqual([]);
  });

  it('prefers the bigger area for a bare name, and the city when it says city', () => {
    expect(labels('cebu')).toEqual(['Cebu (province)']);
    expect(labels('cebu city')).toEqual(['Cebu City (city or town)']);
    expect(labels('malolos')).toEqual(['City of Malolos (city or town)']);
    expect(labels('Malolos City')).toEqual(['City of Malolos (city or town)']);
    expect(labels('manila')).toEqual(['City of Manila (city or town)']);
    expect(labels('metro manila')).toEqual(['Metropolitan Manila (province)']);
    expect(labels('ncr')).toEqual(['National Capital Region (NCR)']);
  });

  it('knows regions by number, nickname and accent-free spelling', () => {
    for (const q of ['calabarzon', 'region 4a', 'region iv-a', 'Region IV A']) {
      expect(labels(q)).toEqual(['Region IV-A (CALABARZON)']);
    }
    expect(labels('central luzon')).toEqual(['Region III (Central Luzon)']);
    expect(labels('mimaropa')).toEqual(['MIMAROPA Region']);
    expect(labels('binan')).toEqual(['City of Biñan (city or town)']);
    expect(labels('Tawi-Tawi')).toEqual(['Tawi-Tawi (province)']);
  });

  it('keeps every town of a shared name, unless a province narrows it', () => {
    expect(labels('san jose')).toEqual(['San Jose (2 towns)']);
    const narrowed = parse('san jose batangas');
    expect(narrowed.terms.map((t) => t.label)).toEqual(['San Jose (city or town)']);
    const place = narrowed.terms[0];
    expect(place.kind === 'place' && place.places.map((p) => p.id)).toEqual(['0401026000']);
    // Removing the town brings back the province.
    expect(place.without).toBe('batangas');
  });

  it('reads status, warning signs and years', () => {
    expect(labels('cancelled 2023')).toEqual(['Cancelled', 'Year 2023']);
    expect(labels('hindi nasimulan bulacan')).toEqual(['Hasn’t started', 'Bulacan (province)']);
    expect(labels('not started')).toEqual(['Hasn’t started']);
    expect(labels('on-going')).toEqual(['Ongoing']);
    expect(labels('red flags')).toEqual(['Any warning sign']);
    expect(labels('may babala')).toEqual(['Any warning sign']);
    expect(labels('delayed roads')).toEqual(['Slow progress', 'Roads']);
    expect(labels('nakatengga')).toEqual(['Slow progress']);
  });

  it('says plainly what the data cannot answer, and filters nothing for it', () => {
    const p = parse('late bridges');
    expect(p.terms.map((t) => t.label)).toEqual(['Bridges']);
    expect(p.notices).toHaveLength(1);
    expect(p.notices[0]).toMatch(/target dates/);
    expect(p.text).toEqual([]);
  });

  it('spots contract IDs', () => {
    expect(term('24CD0103', 'contract')).toMatchObject({ id: '24CD0103', without: '' });
    expect(term('24k10057', 'contract')).toMatchObject({ id: '24K10057' });
  });

  it('leaves other words, and quoted phrases, as text', () => {
    const p = parse('school building davao "san jose"');
    expect(p.terms.map((t) => t.label)).toEqual(['Buildings']);
    expect(p.text).toEqual(['school', 'davao', 'san jose']);
    expect(parse('"cebu"').terms).toEqual([]);
    expect(parse('"cebu"').text).toEqual(['cebu']);
  });

  it('gives each chip the query without it', () => {
    const p = parse('Tulay sa Cebu 2024');
    expect(p.terms.map((t) => t.without)).toEqual(['sa Cebu 2024', 'Tulay sa 2024', 'Tulay sa Cebu']);
  });

  it('does not take part of a typed word as a place', () => {
    // "tawi" alone is not Tawi-Tawi, and "bulacan-based" is one word.
    expect(labels('tawi')).toEqual([]);
    expect(labels('bulacan-based')).toEqual([]);
  });
});

describe('parsedWhere', () => {
  it('turns a query into column filters, with towns also found by name', () => {
    const where = parsedWhere(parse('tulay malolos 2024 bypass'));
    expect(where).toEqual([
      {
        OR: [
          { resolvedCityPsgc: '0301410000' },
          { resolvedCityPsgc: null, resolvedProvinceId: 'bul', OR: [{ name: { contains: 'Malolos', mode: 'insensitive' } }] },
        ],
      },
      { OR: [{ category: { contains: 'bridge', mode: 'insensitive' } }] },
      { infraYear: { in: ['2024'] } },
      {
        OR: [
          { name: { contains: 'bypass', mode: 'insensitive' } },
          { contractorRaw: { contains: 'bypass', mode: 'insensitive' } },
          { id: { startsWith: 'BYPASS' } },
        ],
      },
    ]);
  });

  it('searches an accented town both ways', () => {
    const [where] = parsedWhere(parse('binan'));
    expect(JSON.stringify(where)).toContain('"contains":"Biñan"');
    expect(JSON.stringify(where)).toContain('"contains":"Binan"');
  });
});
