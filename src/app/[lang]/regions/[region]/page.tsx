import { permanentRedirect } from 'next/navigation';
import { regionSlug } from '@/lib/areas/slug';
import { localize } from '@/i18n/config';
import { getLang } from '@/i18n/server';

type Props = { params: Promise<{ region: string }> };

/** Old region pages now go to the region's report card (any spelling of the name is resolved there). */
export default async function RegionPage({ params }: Props) {
  const { region } = await params;
  let name = region;
  try {
    name = decodeURIComponent(region);
  } catch {}
  permanentRedirect(localize(await getLang(), `/areas/${regionSlug(name) || 'unknown'}`));
}
