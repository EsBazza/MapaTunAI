import { describe, it, expect } from 'vitest';
import { NEWS, type NewsItem } from '@/data/news';
import { featuredNews, newsForContractor, newsForProject, newsForProvince } from './news';
import { hasNewsPicture, newsPhotoPath } from './news-photo';

describe('the reviewed news list', () => {
  it('has unique ids and urls', () => {
    expect(new Set(NEWS.map((n) => n.id)).size).toBe(NEWS.length);
    expect(new Set(NEWS.map((n) => n.url)).size).toBe(NEWS.length);
  });

  it.each(NEWS.map((n) => [n.id, n] as const))('%s is complete', (_, n) => {
    expect(n.url).toMatch(/^https:\/\//);
    expect(n.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(n.publishedAt))).toBe(false);
    expect(n.title.trim()).not.toBe('');
    expect(n.outlet.trim()).not.toBe('');
    expect(n.note.en.trim()).not.toBe('');
    expect(n.note.fil.trim()).not.toBe('');
    // Linked to something, or it shows nowhere.
    const a = n.about;
    expect(Boolean(a.projects?.length || a.contractors?.length || a.provinces?.length)).toBe(true);
    for (const id of a.projects ?? []) expect(id).toMatch(/^\d{2}[A-Z][A-Z0-9]\d{4}$/);
    for (const id of a.contractors ?? []) expect(id).toMatch(/^(pcab-\d+|[a-z0-9]{20,})$/);
  });
});

const item = (id: string, publishedAt: string, about: NewsItem['about']): NewsItem => ({
  id,
  url: `https://example.org/${id}`,
  title: id,
  outlet: 'Outlet',
  publishedAt,
  lang: 'en',
  note: { en: 'n', fil: 'n' },
  about,
});

describe('picking news for a page', () => {
  const list = [
    item('proj', '2025-11-01', { projects: ['25CC0148'], contractors: ['pcab-1'], provinces: ['Bulacan'], categories: ['Flood Control and Drainage'] }),
    item('firm', '2025-10-01', { contractors: ['pcab-1'], provinces: ['Bulacan'], categories: ['Flood Control and Drainage'] }),
    item('area', '2025-09-01', { provinces: ['Bulacan'], categories: ['Flood Control and Drainage'] }),
    item('anywhere', '2025-12-01', { provinces: ['Bulacan'] }),
  ];
  const flood = { id: '25CC0148', contractorIds: ['pcab-1'], province: 'Bulacan', category: 'Flood Control and Drainage' };

  it('shows each article once, in the closest group: project, then contractor, then area', () => {
    const n = newsForProject(flood, list);
    expect(n.project.map((x) => x.id)).toEqual(['proj']);
    expect(n.contractor.map((x) => x.id)).toEqual(['firm']);
    expect(n.area.map((x) => x.id)).toEqual(['anywhere', 'area']);
  });

  it('keeps province news to the categories it covers (no flood-control headlines on a school)', () => {
    const school = { id: '24X00001', contractorIds: [], province: 'Bulacan', category: 'Buildings and Facilities' };
    expect(newsForProject(school, list).area.map((x) => x.id)).toEqual(['anywhere']);
  });

  it('a project elsewhere gets nothing', () => {
    expect(newsForProject({ id: '1', contractorIds: [], province: 'Cebu', category: 'Roads' }, list)).toEqual({ project: [], contractor: [], area: [] });
  });

  it('featured: reports that name projects, newest first; the first ones about different projects', () => {
    const reports = [
      item('a', '2026-08-01', { projects: ['25CC0001'] }),
      item('b', '2026-07-01', { projects: ['25CC0001'] }), // same project as a: moves behind "show more"
      item('c', '2026-06-01', { projects: ['25CC0002', '25CC0003'] }),
      item('d', '2026-05-01', { contractors: ['pcab-1'] }), // names no project: not featured
      item('e', '2026-04-01', { projects: ['25CC0004'] }),
      item('f', '2026-03-01', { projects: ['25CC0005'] }),
    ];
    const f = featuredNews(reports, 3);
    expect(f.shown.map((x) => x.id)).toEqual(['a', 'c', 'e']);
    expect(f.more.map((x) => x.id)).toEqual(['b', 'f']);
  });

  it('contractor and province lists, newest first', () => {
    expect(newsForContractor('pcab-1', list).map((x) => x.id)).toEqual(['proj', 'firm']);
    expect(newsForProvince('Bulacan', list).map((x) => x.id)).toEqual(['anywhere', 'proj', 'firm', 'area']);
  });
});

describe('news card pictures', () => {
  it('only for articles that name a project or a province', () => {
    expect(hasNewsPicture({ about: { projects: ['22CC0058'] } })).toBe(true);
    expect(hasNewsPicture({ about: { provinces: ['Bulacan'] } })).toBe(true);
    expect(hasNewsPicture({ about: { contractors: ['pcab-1'] } })).toBe(false);
    expect(hasNewsPicture({ about: {} })).toBe(false);
  });
  it("the outlet's picture counts, and is a plain https address", () => {
    expect(hasNewsPicture({ image: 'https://example.com/a.jpg', about: {} })).toBe(true);
    for (const n of NEWS.filter((x) => x.image)) {
      expect(n.image, n.id).toMatch(/^https:\/\/[^\s'"<>]+$/);
      expect(n.image, `${n.id}: decode &amp; when copying`).not.toContain('&amp;');
    }
  });
  it('every id in the list makes a valid picture path', () => {
    for (const n of NEWS) expect(newsPhotoPath(n.id)).toMatch(/^\/api\/news\/[a-z0-9-]{1,120}\/photo$/);
  });
});
