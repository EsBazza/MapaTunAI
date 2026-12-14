import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { legacyProvince, projectLocation, LOCATION_SELECT } from '@/lib/location';
import type { LocationQuality, Prisma } from '@prisma/client';
import { parseContractors, cleanContractorName } from '@/lib/format';
import { parsePagination } from '@/lib/api';
import { supportedFlags } from '@/lib/anomaly-flags';
import { parseQuery, type ParsedQuery } from '@/lib/search/parse';
import { getPlaceIndex } from '@/lib/search/places';
import { categoryGroup } from '@/lib/search/categories';
import { categoryWhere, parsedWhere } from '@/lib/search/where';

const LOCATION_INCLUDE = {
  resolvedProvince: LOCATION_SELECT.resolvedProvince,
  resolvedRegion: LOCATION_SELECT.resolvedRegion,
} satisfies Prisma.ProjectInclude;

const EXACT_PIN_QUALITIES: LocationQuality[] = ['GPS', 'GPS_NEAR', 'MANUAL'];

type ProjectWithLocation = Prisma.ProjectGetPayload<{ include: typeof LOCATION_INCLUDE }>;

/** Adds `location` and fills the legacy `province` object from the saved location. */
function withLocation(p: ProjectWithLocation) {
  return { ...supportedFlags(p), location: projectLocation(p), province: legacyProvince(p) };
}

/** What the search understood, for the chips on /search (no place lists: "san jose" alone is 10 towns). */
function understood(parsed: ParsedQuery) {
  return {
    terms: parsed.terms.map((t) => ({ kind: t.kind, label: t.label, without: t.without })),
    text: parsed.text,
    notices: parsed.notices,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const region = searchParams.get('region');
    const status = searchParams.get('status');
    const category = searchParams.get('category');
    const flag = searchParams.get('flag');
    const province = searchParams.get('province');
    const locationFilter = searchParams.get('location'); // exact | approximate
    const { page, limit, skip } = parsePagination(searchParams, { defaultLimit: 20, maxLimit: 100 });
    const sort = searchParams.get('sort') ?? 'budgetPHP';
    const order = searchParams.get('order') ?? 'desc';
    const q = searchParams.get('q') ?? searchParams.get('search');

    const contractor = searchParams.get('contractor');
    const contractorExact = searchParams.get('contractorExact')?.trim();

    // Exact contractor match (used by the contractor projects drawer).
    // `contractorRaw` can hold joint ventures and ID suffixes, e.g.
    // "ABC BUILDERS (123) / XYZ CORP (456)", so a plain `contains` would also
    // match "ABC BUILDERS 2". Narrow with `contains`, then keep only rows where
    // one of the parsed contractor names is exactly the requested name.
    if (contractorExact) {
      // Contractor names in the list keep their ID suffix ("NAME (17267)"), but the
      // parsed project names don't, so strip it from the search term too.
      const cleanName = cleanContractorName(contractorExact);
      const target = cleanName.toUpperCase();
      const candidates = await prisma.project.findMany({
        where: { contractorRaw: { contains: cleanName, mode: 'insensitive' } },
        include: LOCATION_INCLUDE,
        orderBy: [{ startDate: 'desc' }, { id: 'asc' }],
        take: 2000,
      });
      const matches = candidates.filter((p: { contractorRaw: string }) =>
        parseContractors(p.contractorRaw).some((n) => n.toUpperCase() === target)
      );
      return Response.json(
        {
          projects: matches.slice(skip, skip + limit).map(withLocation),
          pagination: {
            page,
            limit,
            total: matches.length,
            totalPages: Math.max(1, Math.ceil(matches.length / limit)),
          },
        },
        { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
      );
    }

    const where: Prisma.ProjectWhereInput = {};

    if (contractor) {
      where.contractorRaw = { contains: contractor, mode: 'insensitive' };
    }

    // The query is read into filters (place, kind of work, status, year…) plus
    // words matched against name, contractor and contract ID: src/lib/search.
    const parsed = q?.trim() ? parseQuery(q.trim(), await getPlaceIndex()) : null;
    if (parsed) where.AND = parsedWhere(parsed);

    // Location filters use the saved location (src/lib/location), matched by exact name.
    // Approximate projects (no exact pin) are included and labelled as such.
    const empty = () =>
      Response.json({
        projects: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
        ...(parsed && { understood: understood(parsed) }),
      });
    if (province) {
      const matches = await prisma.province.findMany({
        where: { name: { equals: province.trim(), mode: 'insensitive' } },
        select: { id: true },
      });
      if (matches.length === 0) return empty();
      where.resolvedProvinceId = { in: matches.map((p) => p.id) };
    }
    if (region) {
      const matches = await prisma.region.findMany({
        where: {
          OR: [
            { name: { equals: region.trim(), mode: 'insensitive' } },
            // "CALABARZON" → "Region IV-A (CALABARZON)"
            { name: { contains: `(${region.trim()})`, mode: 'insensitive' } },
            // "MIMAROPA" → "MIMAROPA Region"
            { name: { equals: `${region.trim()} Region`, mode: 'insensitive' } },
          ],
        },
        select: { id: true },
      });
      if (matches.length === 0) return empty();
      where.resolvedRegionId = { in: matches.map((r) => r.id) };
    }
    if (locationFilter === 'exact') where.locationQuality = { in: EXACT_PIN_QUALITIES };
    else if (locationFilter === 'approximate') where.locationQuality = { notIn: EXACT_PIN_QUALITIES };

    if (status) {
      where.status = status;
    }

    if (category && category !== 'All') {
      const group = categoryGroup(category);
      if (group) where.AND = [...((where.AND as Prisma.ProjectWhereInput[] | undefined) ?? []), categoryWhere(group)];
      else where.category = { contains: category, mode: 'insensitive' };
    }

    if (flag) {
      switch (flag) {
        case 'stalled':
          where.flagStalled = true;
          break;
        case 'neverStarted':
          where.flagNeverStarted = true;
          break;
        case 'overdue':
          where.flagOverdue = true;
          break;
        case 'overpaid':
          where.flagOverpaid = true;
          break;
        case 'paymentPending':
          where.flagPaymentPending = true;
          break;
      }
    }

    const validSortFields = ['budgetPHP', 'progress', 'startDate', 'updatedAt'];
    const sortField = validSortFields.includes(sort) ? sort : 'budgetPHP';
    const sortOrder = order === 'asc' ? 'asc' : 'desc';

    // Execute queries in parallel
    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: LOCATION_INCLUDE,
        // Secondary key keeps pages stable when many rows share the sort value.
        // Projects with no start date (still in procurement) sort last either way.
        orderBy: [
          sortField === 'startDate' ? { startDate: { sort: sortOrder, nulls: 'last' } } : { [sortField]: sortOrder },
          { id: 'asc' },
        ],
        skip,
        take: limit,
      }),
      prisma.project.count({ where }),
    ]);

    const resolvedTotal = total;

    return Response.json(
      {
        projects: projects.map(withLocation),
        pagination: {
          page,
          limit,
          total: resolvedTotal,
          totalPages: Math.ceil(resolvedTotal / limit),
        },
        ...(parsed && { understood: understood(parsed) }),
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        },
      }
    );
  } catch (error) {
    console.error('Error fetching projects:', error);
    return Response.json(
      { error: 'Failed to fetch projects' },
      { status: 500 }
    );
  }
}
