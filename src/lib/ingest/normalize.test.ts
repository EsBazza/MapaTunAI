import { describe, it, expect } from 'vitest';
import { diffProject, normalizeDpwhItem, parseDpwhDate, type DpwhListItem } from './normalize';
import { PLACEHOLDER_COORDS } from '@/lib/coords';

// Copied from DPWH's API on 2026-12-14.
const ONGOING: DpwhListItem = {
  contractId: '25AI0087',
  description: 'CONSTRUCTION OF MULTI-PURPOSE BUILDING LABIT PROPER, URDANETA CITY, PANGASINAN',
  category: 'Buildings and Facilities',
  componentCategories: 'Buildings and Facilities',
  status: 'On-Going',
  budget: 6858998.35,
  amountPaid: 0,
  progress: 60.57,
  location: { province: 'Pangasinan 3rd DEO', region: 'Region I' },
  contractor: 'JOJEAN CONSTRUCTION AND DEVELOPMENT CORPORATION (37172)',
  startDate: '2025-02-21',
  completionDate: null,
  infraYear: '2025',
  programName: 'Regular Infra',
  sourceOfFunds: 'Regular Infra - GAA 2025 SSP',
  isLive: false,
  livestreamUrl: null,
  latitude: 15.9577574,
  longitude: 120.530572,
  hasSatelliteImage: true,
};

function ok(item: DpwhListItem) {
  const r = normalizeDpwhItem(item);
  if (!r.ok) throw new Error(r.reason);
  return r.project;
}

describe('normalizeDpwhItem', () => {
  it('maps a real DPWH row', () => {
    const p = ok(ONGOING);
    expect(p).toMatchObject({
      id: '25AI0087',
      status: 'On-Going',
      budgetPHP: 6858998.35,
      amountPaid: 0,
      progress: 60.57,
      completionDate: null,
      implementingOffice: 'Pangasinan 3rd DEO',
      regionText: 'Region I',
      gpsLat: 15.9577574,
      gpsLng: 120.530572,
      infraYear: '2025',
    });
    expect(p.startDate?.toISOString()).toBe('2025-02-21T00:00:00.000Z');
  });

  it('keeps a missing start date missing instead of inventing one', () => {
    expect(ok({ ...ONGOING, status: 'For Procurement', startDate: null }).startDate).toBeNull();
    expect(ok({ ...ONGOING, startDate: '' }).startDate).toBeNull();
  });

  it('uses the placeholder point when coordinates are missing, zero or outside the Philippines', () => {
    for (const bad of [{ latitude: null }, { latitude: 0, longitude: 0 }, { latitude: 40.7, longitude: -74 }]) {
      const p = ok({ ...ONGOING, ...bad });
      expect([p.gpsLat, p.gpsLng]).toEqual([PLACEHOLDER_COORDS.lat, PLACEHOLDER_COORDS.lng]);
    }
  });

  it('clamps progress and never stores a negative payment', () => {
    expect(ok({ ...ONGOING, progress: 140 }).progress).toBe(100);
    expect(ok({ ...ONGOING, progress: -3 }).progress).toBe(0);
    expect(ok({ ...ONGOING, amountPaid: -5 }).amountPaid).toBe(0);
  });

  it('reads numbers sent as text', () => {
    expect(ok({ ...ONGOING, budget: '1,250,000.50' }).budgetPHP).toBe(1250000.5);
  });

  it('normalizes status spellings and keeps "For Procurement"', () => {
    expect(ok({ ...ONGOING, status: 'ongoing' }).status).toBe('On-Going');
    expect(ok({ ...ONGOING, status: 'For Procurement' }).status).toBe('For Procurement');
  });

  it('rejects rows without a usable id or budget', () => {
    expect(normalizeDpwhItem({ ...ONGOING, contractId: '' })).toEqual({ ok: false, reason: 'bad contract id' });
    expect(normalizeDpwhItem({ ...ONGOING, contractId: 'x y' })).toEqual({ ok: false, reason: 'bad contract id' });
    expect(normalizeDpwhItem({ ...ONGOING, budget: null })).toEqual({ ok: false, reason: 'bad budget' });
  });

  it('names an unnamed contractor as unassigned', () => {
    expect(ok({ ...ONGOING, contractor: '  ' }).contractorRaw).toBe('Unassigned Contractor');
  });
});

describe('parseDpwhDate', () => {
  it('ignores impossible years', () => {
    expect(parseDpwhDate('0201-05-11')).toBeNull();
    expect(parseDpwhDate('not a date')).toBeNull();
  });
});

describe('diffProject', () => {
  it('reports only real changes, and which ones matter for history', () => {
    const a = ok(ONGOING);
    expect(diffProject(a, ok(ONGOING))).toEqual({ changed: [], tracked: [] });
    const b = ok({ ...ONGOING, progress: 75, description: 'RENAMED' });
    expect(diffProject(a, b)).toEqual({ changed: ['name', 'progress'], tracked: ['progress'] });
    // Fields we don't store (the region text) are not compared.
    expect(diffProject(a, ok({ ...ONGOING, location: { province: 'Pangasinan 3rd DEO', region: 'Region II' } })).changed).toEqual([]);
  });

  it('compares dates by time, not by object', () => {
    const a = ok(ONGOING);
    expect(diffProject(a, { ...a, startDate: new Date(a.startDate!.getTime()) }).changed).toEqual([]);
    expect(diffProject(a, { ...a, completionDate: new Date('2026-01-01') }).tracked).toEqual(['completionDate']);
  });
});
