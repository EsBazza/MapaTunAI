import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@prisma/client';
import {
  CONTRACTOR_SELECT,
  RISK_WHERE,
  SORT_FIELDS,
  searchContractorIds,
  type ContractorRisk,
} from '@/lib/contractors';

// Late counts are not used: they need project target dates, which DPWH's public
// data doesn't have yet. Cancelled contracts are in the record.

function toPositiveInt(value: string | null, fallback: number): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const q = (searchParams.get('q') ?? searchParams.get('search') ?? '').trim();
    const page = toPositiveInt(searchParams.get('page'), 1);
    const limit = Math.min(toPositiveInt(searchParams.get('limit'), 20), 100);
    const sort = searchParams.get('sort') ?? 'totalValuePHP';
    const order = searchParams.get('order') === 'asc' ? 'asc' : 'desc';
    const riskParam = searchParams.get('risk');
    const risk = riskParam && riskParam in RISK_WHERE ? (riskParam as ContractorRisk) : null;

    // Search (name, former names, PCAB licence) applies to the list and the summary counts.
    const searchWhere: Prisma.ContractorEntityWhereInput = q ? { id: { in: await searchContractorIds(q) } } : {};
    // The risk filter applies to the list (and its pagination) only.
    const listWhere: Prisma.ContractorEntityWhereInput = risk ? { AND: [searchWhere, RISK_WHERE[risk]] } : searchWhere;
    const sortField = (SORT_FIELDS as readonly string[]).includes(sort) ? sort : 'totalValuePHP';

    const [contractors, total, all, clean, cancelled] = await Promise.all([
      prisma.contractorEntity.findMany({
        where: listWhere,
        select: CONTRACTOR_SELECT,
        orderBy: [{ [sortField]: order }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.contractorEntity.count({ where: listWhere }),
      prisma.contractorEntity.count({ where: searchWhere }),
      prisma.contractorEntity.count({ where: { AND: [searchWhere, RISK_WHERE.clean] } }),
      prisma.contractorEntity.count({ where: { AND: [searchWhere, RISK_WHERE.cancelled] } }),
    ]);

    return Response.json(
      {
        contractors,
        counts: { all, clean, cancelled },
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
    );
  } catch (error) {
    console.error('Error fetching contractors:', error);
    return Response.json({ error: 'Could not load contractors. Please try again.' }, { status: 500 });
  }
}
