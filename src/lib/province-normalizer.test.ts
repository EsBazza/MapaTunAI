import { describe, expect, it } from 'vitest';
import { buildProvinceLookup, stripDeoSuffix } from './province-normalizer';

const provinces = ['Pampanga', 'Quezon', 'Metropolitan Manila', 'Cagayan', 'Misamis Oriental', 'Isabela', 'Basilan', 'Batangas', 'Davao del Sur', 'Ilocos Norte'].map(
  (name, i) => ({ id: `p${i}`, name, regionId: 'r' })
);
const nameOf = (id: string | null) => provinces.find((p) => p.id === id)?.name ?? null;
const lookup = buildProvinceLookup(provinces);

describe('province-normalizer', () => {
  it('strips DEO suffixes but keeps "City"', () => {
    expect(stripDeoSuffix('Pampanga 1st DEO')).toBe('Pampanga');
    expect(stripDeoSuffix('Quezon City DEO')).toBe('Quezon City');
  });

  it.each([
    ['Pampanga 1st DEO', 'Pampanga'],
    ['Quezon 2nd DEO', 'Quezon'],
    ['Quezon City DEO', 'Metropolitan Manila'], // was Quezon province
    ['Cagayan de Oro City DEO', 'Misamis Oriental'], // was Cagayan
    ['Isabela City DEO', 'Basilan'], // was Isabela
    ['Metro Manila 3rd DEO', 'Metropolitan Manila'],
    ['Davao City 2nd DEO', 'Davao del Sur'],
    ['Batangas City DEO', 'Batangas'],
  ])('%s → %s', (deo, expected) => expect(nameOf(lookup(deo))).toBe(expected));

  it('returns null instead of guessing a province for region-level offices', () => {
    expect(lookup('Region I', 'Region I (Ilocos Region)')).toBeNull();
    expect(lookup('Unknown Office DEO')).toBeNull();
    expect(lookup('')).toBeNull();
  });
});
