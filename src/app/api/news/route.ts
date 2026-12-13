import { NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { env } from '@/lib/env';
import { jsonError, parsePagination } from '@/lib/api';
import { fetchNewsForProject } from '@/lib/news-scraper';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const projectId = searchParams.get('projectId');
    const contractorName = searchParams.get('contractorName');
    const { limit } = parsePagination(searchParams, { defaultLimit: 20, maxLimit: 50 });

    const where: Prisma.NewsArticleWhereInput = {};
    if (projectId) {
      where.projectId = projectId;
    } else if (contractorName) {
      where.contractorName = { contains: contractorName, mode: 'insensitive' };
    }

    const articles = await prisma.newsArticle.findMany({
      where,
      orderBy: [{ relevanceScore: 'desc' }, { publishedAt: 'desc' }],
      take: limit,
    });

    return Response.json(
      { articles, count: articles.length },
      {
        headers: {
          'Cache-Control': 'public, max-age=300, stale-while-revalidate=900',
        },
      }
    );
  } catch (error) {
    console.error('Error fetching news articles:', error);
    return Response.json({ error: 'Failed to fetch news articles' }, { status: 500 });
  }
}

/**
 * Triggers outbound news searches plus Gemini calls, so it is an internal job
 * (same Bearer CRON_SECRET as /api/cron/sync), never a public endpoint.
 */
export async function POST(request: NextRequest) {
  try {
    if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET()}`) {
      return jsonError(401, 'Unauthorized');
    }
    const body = await request.json();
    const { projectId } = body;

    if (!projectId) {
      return Response.json({ error: 'projectId is required' }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { resolvedProvince: true },
    });

    if (!project) {
      return Response.json({ error: 'Project not found' }, { status: 404 });
    }

    const articles = await fetchNewsForProject({
      id: project.id,
      name: project.name,
      contractorRaw: project.contractorRaw,
      province: project.resolvedProvince,
      location: project.resolvedProvince?.name,
    });

    return Response.json({ success: true, count: articles.length, articles });
  } catch (error) {
    console.error('Error triggering news scrape:', error);
    return Response.json({ error: 'Failed to scrape news articles' }, { status: 500 });
  }
}
