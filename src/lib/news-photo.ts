/**
 * The picture on a news card, built by /api/news/[id]/photo:
 *
 * - the outlet's own share picture, when the reviewed list gives one (credited to the outlet);
 * - else the first project it names that has an exact pin → that site's satellite photo, with its marker;
 * - else the first province it names → a wide aerial view of that province;
 * - else → 404, and the card shows no picture.
 */
import type { NewsItem } from '@/data/news';

/** Whether a card can have a picture at all (the route may still find none). */
export function hasNewsPicture(item: Pick<NewsItem, 'about' | 'image'>): boolean {
  return Boolean(item.image || item.about.projects?.length || item.about.provinces?.length);
}

export const newsPhotoPath = (id: string) => `/api/news/${encodeURIComponent(id)}/photo`;
