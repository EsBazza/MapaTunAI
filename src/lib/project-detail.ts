// Server-only: the full project record for the project page and its API route.
import { cache } from 'react';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { legacyProvince, projectLocation, LOCATION_SELECT } from '@/lib/location';
import { cleanProjectTitle } from '@/lib/title-cleaner';
import { computeRiskScore, withCurrentFlags } from '@/lib/anomaly-flags';
import { getRecordDate } from '@/lib/record-date';
import { directDocumentUrl } from '@/lib/documents';
import { RISK_REPORT_QUERY, reportShowsWork } from '@/lib/reports/public';

const PROJECT_INCLUDE = {
  resolvedProvince: LOCATION_SELECT.resolvedProvince,
  resolvedRegion: LOCATION_SELECT.resolvedRegion,
  contractDocument: { include: { engineerSignature: true } },
  // The companies behind the contractor field, lead first, for links to their pages.
  contractors: { orderBy: { position: 'asc' }, select: { contractor: { select: { id: true, name: true } } } },
  // Only for the risk score; stripped from the result (reports have their own endpoint).
  citizenReports: RISK_REPORT_QUERY,
  // The crowd fix behind a CROWD pin, if any (src/lib/location/crowd.ts).
  locationFixes: { where: { supersededAt: null }, orderBy: { createdAt: 'desc' }, take: 1, select: { people: true, createdAt: true } },
} satisfies Prisma.ProjectInclude;

/**
 * Reads one project from the DB (never the live scraper) and adds the public
 * extras: clean title, risk score, saved location and the real document link.
 * Returns null when the project is not in the records. Throws on DB errors.
 * Wrapped in React.cache so the page and anything else in the same request share one query.
 */
export const loadProjectDetail = cache(async (id: string) => {
  const [stored, recordDate] = await Promise.all([prisma.project.findUnique({ where: { id }, include: PROJECT_INCLUDE }), getRecordDate()]);
  if (!stored) return null;
  // Flags from the current rules, not whatever an older import stored.
  const project = withCurrentFlags(stored, stored.citizenReports.filter(reportShowsWork).length, recordDate);

  const location = projectLocation(project);
  const riskScore = computeRiskScore(project);
  const doc = project.contractDocument;
  const bestDocUrl = directDocumentUrl(doc) ?? '';

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { citizenReports: _riskOnly, locationFixes, ...publicProject } = project;
  const fix = project.locationQuality === 'CROWD' ? locationFixes[0] : undefined;
  return {
    ...publicProject,
    name: cleanProjectTitle(project.name),
    rawName: project.name,
    riskScore,
    location,
    province: legacyProvince(project),
    contractDocument: doc ? { ...doc, sourcePdfUrl: bestDocUrl } : null,
    crowdFix: fix ? { people: fix.people, createdAt: fix.createdAt.toISOString() } : null,
  };
});

export type ProjectDetail = NonNullable<Awaited<ReturnType<typeof loadProjectDetail>>>;
