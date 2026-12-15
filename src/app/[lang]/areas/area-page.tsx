import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { chainPath, findArea, loadAreaDetail } from '@/lib/areas';
import { formatCurrency } from '@/lib/format';
import { AreaView, areaLevelLine } from './area-view';
import { getDict, getLang } from '@/i18n/server';
import { alternatesFor, localize } from '@/i18n/config';

/**
 * Shared by /areas/[region], /[province] and /[city]. Other spellings of a
 * name (old province names, "CALABARZON (Region IV-A)") redirect to the
 * canonical address, so links from anywhere land on one page.
 */
export async function AreaPage({ segments }: { segments: string[] }) {
  const found = await findArea(...segments);
  if (!found) notFound();
  if (!found.canonical) permanentRedirect(localize(await getLang(), chainPath(found.chain)));
  const node = found.chain[found.chain.length - 1];
  const detail = await loadAreaDetail(node.level, node.id);
  return <AreaView chain={found.chain} tree={found.tree} detail={detail} />;
}

export async function areaMetadata(segments: string[]): Promise<Metadata> {
  const found = await findArea(...segments);
  const t = (await getDict()).areas;
  if (!found) return { title: t.meta.fallbackTitle };
  const node = found.chain[found.chain.length - 1];
  const d = await loadAreaDetail(node.level, node.id);
  const description = t.meta.description(
    areaLevelLine(t, found.chain),
    d.projects.toLocaleString('en-PH'),
    formatCurrency(d.budgetPHP),
    d.flagged.toLocaleString('en-PH'),
    d.terminated.toLocaleString('en-PH')
  );
  const title = t.meta.title(node.name);
  return {
    title: `${title} | MapaTunAI`,
    description,
    alternates: alternatesFor(await getLang(), chainPath(found.chain)),
    openGraph: { title, description, type: 'website', siteName: 'MapaTunAI' },
    twitter: { card: 'summary_large_image', title, description },
  };
}
