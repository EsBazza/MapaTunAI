'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PublicReport } from '@/lib/reports/public';
import type { SummaryLang } from '@/lib/ai-summary';
import { useLang } from '@/i18n/client';

export interface ReportsSummary {
  total: number;
  problems: number;
  checks: number;
  avgRating: number | null;
  avgProgress: number | null;
  progressReports: number;
}

interface ReportsPage {
  reports: PublicReport[];
  summary: ReportsSummary;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export const reportsKey = (projectId: string) => ['project-reports', projectId] as const;

/** Published citizen reports for a project, 20 at a time. */
export function useProjectReports(projectId: string | undefined) {
  const query = useInfiniteQuery({
    queryKey: reportsKey(projectId ?? ''),
    enabled: Boolean(projectId),
    initialPageParam: 1,
    queryFn: async ({ pageParam }): Promise<ReportsPage> => {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId ?? '')}/reports?page=${pageParam}&limit=20`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Could not load reports (${res.status})`);
      return res.json();
    },
    getNextPageParam: (last) => (last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined),
    staleTime: 30_000,
  });
  const reports = query.data?.pages.flatMap((p) => p.reports) ?? [];
  const summary = query.data?.pages[0]?.summary ?? null;
  return { ...query, reports, summary };
}

export interface ReporterStatus {
  verified: boolean;
  reporterId?: string;
  expiresAt?: string;
}

export const reporterStatusKey = ['reporter-status'] as const;

/** Is this device SMS-verified? (30-day cookie, checked on the server.) */
export function useReporterStatus(enabled = true) {
  return useQuery({
    queryKey: reporterStatusKey,
    enabled,
    queryFn: async (): Promise<ReporterStatus> => {
      const res = await fetch('/api/verify/status', { cache: 'no-store' });
      if (!res.ok) return { verified: false };
      return res.json();
    },
    staleTime: 60_000,
  });
}

export function useInvalidateReports() {
  const qc = useQueryClient();
  return useCallback(
    (projectId: string) => {
      qc.invalidateQueries({ queryKey: reportsKey(projectId) });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
    },
    [qc]
  );
}

const LANG_KEY = 'mapatunai:summary-lang';

/** English/Filipino choice shared with the Overview tab (same storage key). */
const langListeners = new Set<() => void>();
function subscribeLang(fn: () => void) {
  langListeners.add(fn);
  window.addEventListener('storage', fn);
  return () => {
    langListeners.delete(fn);
    window.removeEventListener('storage', fn);
  };
}
function readLang(): SummaryLang | null {
  try {
    const stored = window.localStorage.getItem(LANG_KEY);
    return stored === 'fil' || stored === 'en' ? stored : null;
  } catch {
    return null;
  }
}

/**
 * The reader's language for written explanations, remembered on this device and shared by
 * every component that uses it. Until they choose, it is the page's language (/fil or English).
 */
export function useSummaryLang(): [SummaryLang, (lang: SummaryLang) => void] {
  const pageLang = useLang();
  const lang = useSyncExternalStore(subscribeLang, readLang, () => null) ?? pageLang;
  const choose = useCallback((next: SummaryLang) => {
    try {
      window.localStorage.setItem(LANG_KEY, next);
    } catch {
      /* storage unavailable */
    }
    langListeners.forEach((fn) => fn());
  }, []);
  return [lang, choose];
}
