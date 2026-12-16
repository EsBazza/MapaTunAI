// Server-only helpers shared by the AI routes (imports prisma).
import { prisma } from '@/lib/prisma';
import { computeRiskScore, withCurrentFlags } from '@/lib/anomaly-flags';
import { getRecordDate } from '@/lib/record-date';
import { RISK_REPORT_QUERY, reportShowsWork } from '@/lib/reports/public';
import { projectLocation, LOCATION_SELECT } from '@/lib/location';
import { cleanProjectTitle } from '@/lib/title-cleaner';
import { buildFacts, parseSummaryCache, type SummaryCache, type SummaryFacts } from '@/lib/ai-summary';

export async function loadProjectForAi(projectId: string) {
  const stored = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      resolvedProvince: LOCATION_SELECT.resolvedProvince,
      resolvedRegion: LOCATION_SELECT.resolvedRegion,
      citizenReports: RISK_REPORT_QUERY,
    },
  });
  if (!stored) return null;
  const project = withCurrentFlags(stored, stored.citizenReports.filter(reportShowsWork).length, await getRecordDate());
  const reports = await prisma.citizenReport.findMany({
    where: { projectId, status: 'PUBLISHED' },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { rating: true, progressEstimate: true, workersSeen: true, comment: true },
  });

  // Same saved location the rest of the site shows (province level is reliable
  // even when the pin is not).
  const loc = projectLocation(project);
  const riskScore = computeRiskScore(project);
  const facts: SummaryFacts = buildFacts({
    ...project,
    reports,
    name: cleanProjectTitle(project.name),
    provinceName: loc.province,
    regionName: loc.region,
    riskScore,
  });
  return { project, facts, riskScore };
}

/**
 * Read-modify-write of the cache column, re-reading first so the summary and
 * satellite writers don't overwrite each other's entries.
 */
export async function updateAiCache(projectId: string, mutate: (cache: SummaryCache) => void): Promise<void> {
  try {
    const row = await prisma.project.findUnique({ where: { id: projectId }, select: { aiSummary: true } });
    const cache = parseSummaryCache(row?.aiSummary);
    mutate(cache);
    await prisma.project.update({ where: { id: projectId }, data: { aiSummary: JSON.stringify(cache) } });
  } catch (err) {
    console.warn(`Failed to save AI cache for ${projectId}:`, err);
  }
}
