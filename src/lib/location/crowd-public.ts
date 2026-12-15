// Server-only: what the public sees about crowd fixes. Never the visitors' own spots.
import { cache } from 'react';
import { prisma } from '@/lib/prisma';

export interface PublicLocationFix {
  id: string;
  people: number;
  createdAt: string;
  supersededAt: string | null;
  /** /api/location-photos/{id} for each visitor's photo behind this fix. */
  photos: string[];
}

export interface LocationHistory {
  /** Different verified visitors with a spot that still counts. */
  visitors: number;
  /** Newest first. */
  fixes: PublicLocationFix[];
}

export const loadLocationHistory = cache(async (projectId: string): Promise<LocationHistory> => {
  const [visitors, fixes] = await Promise.all([
    prisma.locationProposal.count({ where: { projectId, status: 'ACTIVE' } }),
    prisma.locationFix.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        people: true,
        createdAt: true,
        supersededAt: true,
        proposals: { orderBy: { createdAt: 'asc' }, select: { id: true } },
      },
    }),
  ]);
  return {
    visitors,
    fixes: fixes.map((f) => ({
      id: f.id,
      people: f.people,
      createdAt: f.createdAt.toISOString(),
      supersededAt: f.supersededAt?.toISOString() ?? null,
      photos: f.proposals.map((p) => `/api/location-photos/${p.id}`),
    })),
  };
});
