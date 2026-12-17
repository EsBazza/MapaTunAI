/**
 * The picture on a news card. Never the outlet's own photo (theirs to license):
 * our satellite imagery of the place the article is about, built by
 * /api/news/[id]/photo:
 *
 * - the first project it names that has an exact pin → that site, latest photo, with its marker;
 * - else the first province it names → a wide aerial view of that province;
 * - else → 404, and the card shows no picture.
 */
import type { NewsItem } from '@/data/news';

/** Whether a card can have a picture at all (the route may still find none). */
export function hasNewsPicture(item: Pick<NewsItem, 'about'>): boolean {
  return Boolean(item.about.projects?.length || item.about.provinces?.length);
}

export const newsPhotoPath = (id: string) => `/api/news/${encodeURIComponent(id)}/photo`;
