import { NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { displayLocation } from '@/lib/location';
import { cleanProjectTitle } from '@/lib/title-cleaner';
import { computeRiskScore } from '@/lib/anomaly-flags';
import { isValidProjectId, jsonError } from '@/lib/api';
import { PUBLIC_REVIEW_SELECT } from '@/lib/review-select';
import { RISK_REPORT_QUERY } from '@/lib/reports/public';

const PROJECT_INCLUDE = {
  province: { include: { region: true } },
  comments: {
    where: { phoneVerified: true },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      text: true,
      severity: true,
      rationale: true,
      corroborationCount: true,
      photoUrl: true,
      createdAt: true,
    },
  },
  reviews: {
    orderBy: { createdAt: 'desc' },
    select: PUBLIC_REVIEW_SELECT,
  },
  contractDocument: { include: { engineerSignature: true } },
  // Only for the risk score; stripped from the response (reports have their own endpoint).
  citizenReports: RISK_REPORT_QUERY,
} satisfies Prisma.ProjectInclude;

function findProject(id: string) {
  return prisma.project.findUnique({ where: { id }, include: PROJECT_INCLUDE });
}

/** True for a document URL that points at an actual file rather than a DPWH landing page. */
function isRealDocUrl(url: string | null | undefined): url is string {
  return !!url && url.startsWith('http') && !url.includes('dpwh.gov.ph/dpwh/business');
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const id = decodeURIComponent(rawId).trim();
    if (!isValidProjectId(id)) return jsonError(400, 'That is not a valid project ID.');

    // Read-only: missing projects are added by the offline sync, never by a page view
    // (the live scraper is slow, needs Python, and writes to the DB).
    const project = await findProject(id);

    if (!project) {
      return jsonError(404, 'We could not find this project in the DPWH records.');
    }

    // The DB province can be wrong for older imports; prefer the one the GPS point falls in.
    const location = displayLocation(project);
    const resolvedProvince = location.province;
    const resolvedRegion = location.region || project.province?.region?.name;

    const riskScore = computeRiskScore(project);
    const doc = project.contractDocument;
    const bestDocUrl = doc
      ? [doc.contractAgreementUrl, doc.noticeToProceedUrl, doc.noticeOfAwardUrl, doc.advertisementUrl, doc.sourcePdfUrl].find(
          isRealDocUrl
        ) ?? ''
      : '';

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { citizenReports: _riskOnly, ...publicProject } = project;
    const enrichedProject = {
      ...publicProject,
      name: cleanProjectTitle(project.name),
      rawName: project.name,
      riskScore,
      location,
      province: {
        id: project.province?.id || '',
        name: resolvedProvince || '',
        region: {
          id: project.province?.region?.id || '',
          name: resolvedRegion || '',
        },
      },
      contractDocument: doc ? { ...doc, sourcePdfUrl: bestDocUrl } : null,
    };

    return Response.json(
      { project: enrichedProject, riskScore },
      // CDN-only caching: a browser max-age made refetch() after submitting a report
      // return the old copy for up to a minute.
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
    );
  } catch (error) {
    console.error('Error fetching project:', error);
    return jsonError(500, 'Something went wrong while loading this project. Please try again.');
  }
}
