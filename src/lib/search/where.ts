/**
 * Database filters for a parsed query. Every condition is a plain column match
 * (ILIKE '%word%' on name, contractor and category uses the trigram indexes
 * from migration 20261215000000_search_trigram), so no joins are needed.
 */
import type { Prisma } from '@prisma/client';
import type { CategoryGroup } from './categories';
import { placeBaseName, type ParsedQuery, type Place } from './parse';

export function categoryWhere(group: CategoryGroup): Prisma.ProjectWhereInput {
  return { OR: group.contains.map((c) => ({ category: { contains: c, mode: 'insensitive' } })) };
}

export const FLAGGED_WHERE: Prisma.ProjectWhereInput = {
  OR: [{ flagNeverStarted: true }, { flagStalled: true }, { flagOverdue: true }, { flagOverpaid: true }],
};

/**
 * A town: projects pinned inside it, plus projects with no exact pin in its
 * province whose name mentions it (most DPWH titles name the town).
 */
function placeWhere(p: Place): Prisma.ProjectWhereInput {
  if (p.kind === 'region') return { resolvedRegionId: p.id };
  if (p.kind === 'province') return { resolvedProvinceId: p.id };
  const base = placeBaseName(p.name);
  const spellings = [...new Set([base, base.normalize('NFD').replace(/[̀-ͯ]/g, '')])];
  const unpinned: Prisma.ProjectWhereInput = {
    resolvedCityPsgc: null,
    ...(p.parentId ? { resolvedProvinceId: p.parentId } : {}),
    OR: spellings.map((s) => ({ name: { contains: s, mode: 'insensitive' as const } })),
  };
  return { OR: [{ resolvedCityPsgc: p.id }, unpinned] };
}

function textWhere(word: string): Prisma.ProjectWhereInput {
  return {
    OR: [
      { name: { contains: word, mode: 'insensitive' } },
      { contractorRaw: { contains: word, mode: 'insensitive' } },
      { id: { startsWith: word.toUpperCase() } },
    ],
  };
}

/** All conditions of the query, to AND with the page's own filters. */
export function parsedWhere(parsed: ParsedQuery): Prisma.ProjectWhereInput[] {
  const and: Prisma.ProjectWhereInput[] = [];
  const places: Place[] = [];
  const groups: CategoryGroup[] = [];
  const statuses: string[] = [];
  const years: string[] = [];
  for (const t of parsed.terms) {
    switch (t.kind) {
      case 'place':
        places.push(...t.places);
        break;
      case 'category':
        groups.push(t.group);
        break;
      case 'status':
        statuses.push(t.status);
        break;
      case 'year':
        years.push(t.year);
        break;
      case 'flag':
        and.push(t.flag === 'neverStarted' ? { flagNeverStarted: true } : t.flag === 'stalled' ? { flagStalled: true } : FLAGGED_WHERE);
        break;
      case 'contract':
        and.push({ id: t.id });
        break;
    }
  }
  // Several of one kind are alternatives: "bulacan pampanga" is either province.
  if (places.length) and.push(places.length === 1 ? placeWhere(places[0]) : { OR: places.map(placeWhere) });
  if (groups.length) and.push(groups.length === 1 ? categoryWhere(groups[0]) : { OR: groups.map(categoryWhere) });
  if (statuses.length) and.push({ status: { in: statuses } });
  if (years.length) and.push({ infraYear: { in: years } });
  for (const w of parsed.text) and.push(textWhere(w));
  return and;
}
