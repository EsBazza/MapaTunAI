import { NextRequest } from 'next/server';
import { isValidProjectId, jsonError } from '@/lib/api';
import { loadProjectDetail } from '@/lib/project-detail';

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
    const enrichedProject = await loadProjectDetail(id);

    if (!enrichedProject) {
      return jsonError(404, 'We could not find this project in the DPWH records.');
    }

    return Response.json(
      { project: enrichedProject, riskScore: enrichedProject.riskScore },
      // CDN-only caching: a browser max-age made refetch() after submitting a report
      // return the old copy for up to a minute.
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
    );
  } catch (error) {
    console.error('Error fetching project:', error);
    return jsonError(500, 'Something went wrong while loading this project. Please try again.');
  }
}
