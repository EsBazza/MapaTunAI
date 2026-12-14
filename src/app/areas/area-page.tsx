import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { chainPath, findArea, levelLine, loadAreaDetail } from '@/lib/areas';
import { formatCurrency } from '@/lib/format';
import { AreaView } from './area-view';

/**
 * Shared by /areas/[region], /[province] and /[city]. Other spellings of a
 * name (old province names, "CALABARZON (Region IV-A)") redirect to the
 * canonical address, so links from anywhere land on one page.
 */
export async function AreaPage({ segments }: { segments: string[] }) {
  const found = await findArea(...segments);
  if (!found) notFound();
  if (!found.canonical) permanentRedirect(chainPath(found.chain));
  const node = found.chain[found.chain.length - 1];
  const detail = await loadAreaDetail(node.level, node.id);
  return <AreaView chain={found.chain} tree={found.tree} detail={detail} />;
}

export async function areaMetadata(segments: string[]): Promise<Metadata> {
  const found = await findArea(...segments);
  if (!found) return { title: 'Area | MapaTunAI' };
  const node = found.chain[found.chain.length - 1];
  const d = await loadAreaDetail(node.level, node.id);
  const description =
    `${levelLine(found.chain)}. ${d.projects.toLocaleString('en-PH')} DPWH projects worth ${formatCurrency(d.budgetPHP)}` +
    ` · ${d.flagged.toLocaleString('en-PH')} with warning signs · ${d.terminated.toLocaleString('en-PH')} cancelled.`;
  const title = `${node.name}: projects and warning signs`;
  return {
    title: `${title} | MapaTunAI`,
    description,
    alternates: { canonical: chainPath(found.chain) },
    openGraph: { title, description, type: 'website', siteName: 'MapaTunAI' },
    twitter: { card: 'summary_large_image', title, description },
  };
}
