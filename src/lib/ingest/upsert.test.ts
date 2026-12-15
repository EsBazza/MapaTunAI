import { describe, it, expect, vi } from 'vitest';
import { Prisma, type PrismaClient } from '@prisma/client';
import { planBatch, writeRows, VALUES_PER_ROW, type StoredProject, type UpsertContext } from './upsert';
import { normalizeDpwhItem, type DpwhListItem, type NormalizedProject } from './normalize';
import { PLACEHOLDER_COORDS } from '@/lib/coords';

const ITEM: DpwhListItem = {
  contractId: '25AI0087',
  description: 'CONSTRUCTION OF MULTI-PURPOSE BUILDING LABIT PROPER, URDANETA CITY, PANGASINAN',
  category: 'Buildings and Facilities',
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
  latitude: 15.9577574,
  longitude: 120.530572,
  hasSatelliteImage: true,
};

function project(over: DpwhListItem = {}): NormalizedProject {
  const r = normalizeDpwhItem({ ...ITEM, ...over });
  if (!r.ok) throw new Error(r.reason);
  return r.project;
}

function storedFrom(p: NormalizedProject, over: Partial<StoredProject> = {}): StoredProject {
  return {
    id: p.id, name: p.name, category: p.category, status: p.status, budgetPHP: p.budgetPHP, amountPaid: p.amountPaid,
    progress: p.progress, startDate: p.startDate, completionDate: p.completionDate, contractorRaw: p.contractorRaw,
    implementingOffice: p.implementingOffice, gpsLat: p.gpsLat, gpsLng: p.gpsLng, infraYear: p.infraYear,
    programName: p.programName, sourceOfFunds: p.sourceOfFunds, isLive: p.isLive, livestreamUrl: p.livestreamUrl,
    hasSatelliteImage: p.hasSatelliteImage, provinceId: 'prov-pangasinan', locationQuality: 'GPS',
    resolvedProvinceId: 'prov-pangasinan', resolvedRegionId: 'reg-1', resolvedCityPsgc: '0105546000',
    ...over,
  };
}

function context(): UpsertContext & { resolve: ReturnType<typeof vi.fn> } {
  return {
    provinceOf: () => 'prov-pangasinan',
    resolve: vi.fn(() => ({ provinceId: 'prov-x', regionId: 'reg-x', cityPsgc: null, quality: 'GPS' as const })),
  };
}

describe('planBatch', () => {
  it('inserts a project we have never seen and works out its location', () => {
    const ctx = context();
    const plan = planBatch([project()], new Map(), ctx);
    expect(plan.inserted).toEqual(['25AI0087']);
    expect(plan.rows[0]).toMatchObject({ isNew: true, relocated: true, location: { provinceId: 'prov-x' } });
  });

  it('leaves an unchanged project alone', () => {
    const p = project();
    const plan = planBatch([p], new Map([[p.id, storedFrom(p)]]), context());
    expect(plan).toMatchObject({ unchanged: 1, rows: [], inserted: [] });
    expect(plan.changed.size).toBe(0);
  });

  it('records before and after values of tracked fields', () => {
    const p = project();
    const plan = planBatch([project({ progress: 75, status: 'Completed' })], new Map([[p.id, storedFrom(p)]]), context());
    expect(plan.changed.get(p.id)).toEqual({ status: ['On-Going', 'Completed'], progress: [60.57, 75] });
    expect(plan.rows[0].relocated).toBe(false);
  });

  it('keeps the stored location when the coordinates did not change', () => {
    const p = project();
    const ctx = context();
    planBatch([project({ progress: 80 })], new Map([[p.id, storedFrom(p)]]), ctx);
    expect(ctx.resolve).not.toHaveBeenCalled();
  });

  it('works the location out again when DPWH moves the pin', () => {
    const p = project();
    const ctx = context();
    const plan = planBatch([project({ latitude: 16.05 })], new Map([[p.id, storedFrom(p)]]), ctx);
    expect(ctx.resolve).toHaveBeenCalledOnce();
    expect(plan.rows[0]).toMatchObject({ relocated: true, gpsLat: 16.05 });
  });

  it('keeps our pin when DPWH stops sending coordinates', () => {
    const p = project();
    const ctx = context();
    const plan = planBatch([project({ latitude: null, longitude: null })], new Map([[p.id, storedFrom(p)]]), ctx);
    expect(plan.unchanged).toBe(1);
    expect(ctx.resolve).not.toHaveBeenCalled();
  });

  it('uses the placeholder only when we never had a pin', () => {
    const plan = planBatch([project({ latitude: null })], new Map(), context());
    expect([plan.rows[0].gpsLat, plan.rows[0].gpsLng]).toEqual([PLACEHOLDER_COORDS.lat, PLACEHOLDER_COORDS.lng]);
  });

  it.each(['MANUAL', 'CROWD'] as const)('never works out again a location people set (%s)', (quality) => {
    const p = project();
    const ctx = context();
    const stored = new Map([[p.id, storedFrom(p, { locationQuality: quality })]]);
    // DPWH moving its own pin is not a change for a location people set.
    const moved = planBatch([project({ latitude: 16.05 })], stored, ctx);
    expect(moved.unchanged).toBe(1);
    expect(moved.rows).toHaveLength(0);
    // Other changes are written, with the pin and location kept.
    const plan = planBatch([project({ latitude: 16.05, progress: 75 })], stored, ctx);
    expect(ctx.resolve).not.toHaveBeenCalled();
    expect(plan.rows[0]).toMatchObject({
      relocated: false,
      gpsLat: p.gpsLat,
      location: { quality, provinceId: 'prov-pangasinan' },
    });
  });

  it('counts each changed field', () => {
    const p = project();
    const plan = planBatch([project({ progress: 70 })], new Map([[p.id, storedFrom(p, { implementingOffice: null })]]), context());
    expect(Object.fromEntries(plan.fieldCounts)).toEqual({ progress: 1, implementingOffice: 1 });
  });
});

describe('writeRows', () => {
  it('keeps every statement under the Postgres limit of 32,767 values', async () => {
    const counts: number[] = [];
    const db = {
      $executeRaw: vi.fn((strings: TemplateStringsArray, ...values: unknown[]) => {
        counts.push(Prisma.sql(strings, ...values).values.length);
        return Promise.resolve(0);
      }),
    } as unknown as PrismaClient;
    const items = Array.from({ length: 2_500 }, (_, i) => project({ contractId: `25AI${String(i).padStart(5, '0')}` }));
    const { rows } = planBatch(items, new Map(), context());

    await writeRows(db, rows, new Date('2026-12-14T00:00:00Z'));

    expect(counts).toHaveLength(3);
    expect(counts[0]).toBe(1_000 * VALUES_PER_ROW);
    expect(Math.max(...counts)).toBeLessThanOrEqual(32_767);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(2_500 * VALUES_PER_ROW);
  });
});
