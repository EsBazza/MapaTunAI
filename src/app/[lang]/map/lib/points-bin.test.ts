import { describe, expect, it } from 'vitest';
import { gzipSync } from 'node:zlib';
import { decodePointsBin, encodePointsBin, gunzipPoints, readPointsHeader } from './points-bin';
import type { PointsFile } from './map-types';

describe('points.bin', () => {
  const sample: PointsFile = {
    version: 2,
    generatedAt: '2026-12-14T00:00:00Z',
    count: 3,
    budgetUnit: 1000,
    unpinned: 5,
    metadata: { regions: ['R'], provinces: ['P'], provinceToRegion: [0], statusLabels: ['Completed'], provinceTotals: [] },
    cats: ['Roads'],
    nameShard: 2000,
    i: ['24CD0103', '25AI0087', 'X'],
    x: [121.01234, 121.01235, 116.5],
    y: [14.5, -4.00001, 21.99999],
    b: [0, 6858, 9_007_199_254],
    g: [0, 60.6, 100],
    s: [0, 1, 4],
    r: [0, -1, 16],
    v: [0, -1, 300],
    f: [0, 4, 31],
    c: [0, 0, 5],
  } as unknown as PointsFile;

  it('gives back exactly what went in', () => {
    expect(decodePointsBin(encodePointsBin(sample))).toEqual(sample);
  });

  it('reads the header without the columns', () => {
    const { header } = readPointsHeader(encodePointsBin(sample));
    expect(header).toMatchObject({ count: 3, unpinned: 5, nameShard: 2000 });
  });

  it('rejects other files', () => {
    expect(() => decodePointsBin(new TextEncoder().encode('{"count":1}'))).toThrow(/points\.bin/);
  });

  it('unpacks the gzipped file, and passes through one a host already unpacked', async () => {
    const bin = encodePointsBin(sample);
    const gz = gzipSync(bin);
    const asBuffer = (b: Uint8Array) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
    expect(decodePointsBin(await gunzipPoints(asBuffer(gz)))).toEqual(sample);
    expect(decodePointsBin(await gunzipPoints(asBuffer(bin)))).toEqual(sample);
  });
});
