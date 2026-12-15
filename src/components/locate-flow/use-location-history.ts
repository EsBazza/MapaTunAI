'use client';

import { useQuery } from '@tanstack/react-query';
import type { LocationHistory } from '@/lib/location/crowd-public';

export const locationHistoryKey = (projectId: string) => ['location-history', projectId] as const;

/** Crowd fixes and how many visitors have helped (GET /api/projects/[id]/location). */
export function useLocationHistory(projectId: string, enabled = true) {
  return useQuery<LocationHistory>({
    queryKey: locationHistoryKey(projectId),
    queryFn: async () => {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/location`);
      if (!res.ok) throw new Error('Failed to load the location history');
      return res.json();
    },
    enabled,
    staleTime: 30_000,
  });
}
