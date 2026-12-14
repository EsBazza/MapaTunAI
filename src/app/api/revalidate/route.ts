/**
 * Called by the nightly sync (.github/workflows/sync.yml) after it imports new
 * data, so cached totals refresh. Bearer CRON_SECRET only.
 */
import { revalidateTag } from 'next/cache';
import { env } from '@/lib/env';
import { STATS_TAG } from '@/lib/stats';

/** Everything the sync's data feeds. */
const TAGS = [STATS_TAG];

export async function POST(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET()}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  for (const tag of TAGS) revalidateTag(tag, 'max');
  return Response.json({ revalidated: TAGS });
}
