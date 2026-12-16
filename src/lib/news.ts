/**
 * Picks the reviewed news (src/data/news.ts) for a page. A project page shows
 * articles about the project first, then about its contractors, then about its
 * province (for the categories the article covers), each article once.
 */
import { NEWS, type NewsItem } from '@/data/news';

const newestFirst = (a: NewsItem, b: NewsItem) => b.publishedAt.localeCompare(a.publishedAt);

export interface ProjectNews {
  project: NewsItem[];
  contractor: NewsItem[];
  area: NewsItem[];
}

export function newsForProject(
  p: { id: string; contractorIds: string[]; province: string | null; category: string },
  list: NewsItem[] = NEWS,
): ProjectNews {
  const seen = new Set<string>();
  const take = (items: NewsItem[]) => {
    const out = items.filter((n) => !seen.has(n.id)).sort(newestFirst);
    out.forEach((n) => seen.add(n.id));
    return out;
  };
  const project = take(list.filter((n) => n.about.projects?.includes(p.id)));
  const contractor = take(list.filter((n) => n.about.contractors?.some((c) => p.contractorIds.includes(c))));
  const area = take(
    list.filter(
      (n) =>
        p.province !== null &&
        n.about.provinces?.includes(p.province) &&
        (!n.about.categories || n.about.categories.includes(p.category)),
    ),
  );
  return { project, contractor, area };
}

export function newsForContractor(id: string, list: NewsItem[] = NEWS): NewsItem[] {
  return list.filter((n) => n.about.contractors?.includes(id)).sort(newestFirst);
}

export function newsForProvince(name: string, list: NewsItem[] = NEWS): NewsItem[] {
  return list.filter((n) => n.about.provinces?.includes(name)).sort(newestFirst);
}

export function homeNews(list: NewsItem[] = NEWS, limit = 3): NewsItem[] {
  return list.filter((n) => n.about.home).sort(newestFirst).slice(0, limit);
}
