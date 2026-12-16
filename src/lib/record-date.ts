/**
 * The date the project record describes: when the last import finished. Warning
 * signs that count time (src/lib/anomaly-flags.ts, FlagOptions.asOf) count up
 * to it, so pages agree with the flags the import stored. Server-only.
 */
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { lastImportDate } from '@/lib/ingest/flags';
import { STATS_TAG } from '@/lib/stats';

/** lastImportDate as an ISO string (null: signs count to today), cached with the national totals (the sync refreshes both). */
export const getRecordDate = unstable_cache(
  async (): Promise<string | null> => (await lastImportDate(prisma))?.toISOString() ?? null,
  ['record-date-v1'],
  { tags: [STATS_TAG], revalidate: 6 * 60 * 60 },
);
