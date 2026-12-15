import { describe, expect, it } from 'vitest';
import {
  CROWD_RADIUS_M,
  decideCrowdFix,
  distanceM,
  findBestCluster,
  photoRefusal,
  visitorRefusal,
  type Spot,
} from './crowd';

// Around Malolos. 0.001° of latitude ≈ 111 m.
const BASE = { lat: 14.8433, lng: 120.8114 };
const spot = (id: string, dLatM: number, dLngM = 0, reporterId = `r-${id}`): Spot => ({
  id,
  reporterId,
  lat: BASE.lat + dLatM / 111_195,
  lng: BASE.lng + dLngM / (111_195 * Math.cos((BASE.lat * Math.PI) / 180)),
});
const anywhere = () => true;

describe('distanceM', () => {
  it('measures metres', () => {
    expect(distanceM(spot('a', 0), spot('b', 100))).toBeCloseTo(100, 0);
    expect(distanceM(spot('a', 0), spot('b', 0, 100))).toBeCloseTo(100, 0);
  });
});

describe('findBestCluster', () => {
  it('needs two different people', () => {
    expect(findBestCluster([spot('a', 0)])).toBeNull();
    expect(findBestCluster([spot('a', 0, 0, 'same'), spot('b', 10, 0, 'same')])).toBeNull();
  });

  it('joins two people within 150 m, at the middle of their spots', () => {
    const c = findBestCluster([spot('a', 0), spot('b', 140)]);
    expect(c?.members.map((m) => m.id)).toEqual(['a', 'b']);
    expect(distanceM(c!, spot('mid', 70))).toBeLessThan(1);
  });

  it('keeps people more than 150 m apart separate', () => {
    expect(findBestCluster([spot('a', 0), spot('b', CROWD_RADIUS_M + 5)])).toBeNull();
  });

  it('requires everyone in a group to be within 150 m of each other, not just of one person', () => {
    // a—b 140 m, b—c 140 m, a—c 280 m: only pairs agree.
    const c = findBestCluster([spot('a', 0), spot('b', 140), spot('c', 280)]);
    expect(c?.members).toHaveLength(2);
  });

  it('prefers the larger group', () => {
    const c = findBestCluster([spot('x', 2000), spot('y', 2050), spot('a', 0), spot('b', 30), spot('c', 0, 40)]);
    expect(c?.members.map((m) => m.id).sort()).toEqual(['a', 'b', 'c']);
  });

  it('breaks ties toward the tighter group', () => {
    const c = findBestCluster([spot('a', 0), spot('b', 140), spot('x', 3000), spot('y', 3010)]);
    expect(c?.members.map((m) => m.id).sort()).toEqual(['x', 'y']);
  });
});

describe('decideCrowdFix', () => {
  it('fixes an unpinned project when two people agree', () => {
    const d = decideCrowdFix({ spots: [spot('a', 0), spot('b', 50)], current: null, inArea: anywhere });
    expect(d.action).toBe('fix');
  });

  it('does nothing with one person', () => {
    expect(decideCrowdFix({ spots: [spot('a', 0)], current: null, inArea: anywhere })).toEqual({
      action: 'none',
      reason: 'not_enough_people',
    });
  });

  it('refuses a point outside the recorded area', () => {
    const d = decideCrowdFix({ spots: [spot('a', 0), spot('b', 50)], current: null, inArea: () => false });
    expect(d).toEqual({ action: 'none', reason: 'outside_area' });
  });

  it('keeps a 2-person fix against another pair elsewhere', () => {
    const current = { ...spot('fix', 0), people: 2 };
    const d = decideCrowdFix({ spots: [spot('a', 0), spot('b', 20), spot('x', 5000), spot('y', 5020)], current, inArea: anywhere });
    expect(d).toEqual({ action: 'none', reason: 'fix_stands' });
  });

  it('replaces a 2-person fix with 3 people elsewhere', () => {
    const current = { ...spot('fix', 0), people: 2 };
    const d = decideCrowdFix({
      spots: [spot('a', 0), spot('b', 20), spot('x', 5000), spot('y', 5020), spot('z', 5040)],
      current,
      inArea: anywhere,
    });
    expect(d.action).toBe('replace');
  });

  it('refines the fix when a third person agrees at the same place', () => {
    const current = { ...spot('fix', 10), people: 2 };
    const d = decideCrowdFix({ spots: [spot('a', 0), spot('b', 20), spot('c', 40)], current, inArea: anywhere });
    expect(d.action).toBe('refine');
  });

  it('a 3-person fix needs a group of 4 elsewhere to move', () => {
    const current = { ...spot('fix', 0), people: 3 };
    const three = [spot('x', 5000), spot('y', 5020), spot('z', 5040)];
    expect(decideCrowdFix({ spots: three, current, inArea: anywhere }).action).toBe('none');
    expect(decideCrowdFix({ spots: [...three, spot('w', 5010)], current, inArea: anywhere }).action).toBe('replace');
  });
});

describe('visitorRefusal', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const ok = {
    reporterCreatedAt: new Date('2026-12-10T00:00:00Z'),
    proposalsLast24h: 0,
    alreadyProposed: false,
    accuracyM: 12,
    inArea: true,
    now,
  };
  it('lets a settled, accurate visitor through', () => expect(visitorRefusal(ok)).toBeNull());
  it('needs the phone verified at least 24 h ago', () =>
    expect(visitorRefusal({ ...ok, reporterCreatedAt: new Date('2026-12-15T00:00:00Z') })).toBe('too_new'));
  it('allows one proposal per project', () => expect(visitorRefusal({ ...ok, alreadyProposed: true })).toBe('already_proposed'));
  it('allows 3 a day', () => {
    expect(visitorRefusal({ ...ok, proposalsLast24h: 2 })).toBeNull();
    expect(visitorRefusal({ ...ok, proposalsLast24h: 3 })).toBe('daily_limit');
  });
  it('needs GPS accuracy of 50 m or better', () => {
    expect(visitorRefusal({ ...ok, accuracyM: 50 })).toBeNull();
    expect(visitorRefusal({ ...ok, accuracyM: 51 })).toBe('inaccurate');
    expect(visitorRefusal({ ...ok, accuracyM: Number.NaN })).toBe('inaccurate');
  });
  it('needs the spot inside the recorded area', () => expect(visitorRefusal({ ...ok, inArea: false })).toBe('outside_area'));
});

describe('photoRefusal', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  it('accepts a fresh photo, or one with no camera time', () => {
    expect(photoRefusal({ photoReused: false, photoTakenAt: new Date('2026-12-15T09:00:00Z'), now })).toBeNull();
    expect(photoRefusal({ photoReused: false, photoTakenAt: null, now })).toBeNull();
  });
  it('refuses a photo used before', () => expect(photoRefusal({ photoReused: true, photoTakenAt: null, now })).toBe('photo_reused'));
  it('refuses a photo taken more than 24 h ago', () =>
    expect(photoRefusal({ photoReused: false, photoTakenAt: new Date('2026-12-14T11:00:00Z'), now })).toBe('photo_old'));
});
