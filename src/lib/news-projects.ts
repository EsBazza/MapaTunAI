/**
 * The records behind the home page's featured news: each project an article names,
 * with what a row needs. Cached with the national totals; the sync refreshes both.
 * Server-only.
 */
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { STATS_TAG } from '@/lib/stats';

export interface NewsProject {
  id: string;
  name: string;
  status: string;
  progress: number;
  budgetPHP: number;
  flagNeverStarted: boolean;
  flagStalled: boolean;
  flagOverdue: boolean;
  flagOverpaid: boolean;
}

export const getNewsProjects = unstable_cache(
  async (ids: string[]): Promise<NewsProject[]> =>
    prisma.project.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        status: true,
        progress: true,
        budgetPHP: true,
        flagNeverStarted: true,
        flagStalled: true,
        flagOverdue: true,
        flagOverpaid: true,
      },
    }),
  ['news-projects-v1'],
  { tags: [STATS_TAG], revalidate: 6 * 60 * 60 },
);
