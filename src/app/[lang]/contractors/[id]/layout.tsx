import type { Metadata } from 'next';
import { formatCurrency } from '@/lib/format';
import { loadContractor } from '@/lib/contractors';
import { getDict, getLang } from '@/i18n/server';
import { alternatesFor } from '@/i18n/config';

type Props = { params: Promise<{ id: string }> };

/** Title and description for search results and link previews; the image is opengraph-image.tsx. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const c = await loadContractor(decodeURIComponent(id));
  const t = (await getDict()).contractors.meta;
  if (!c) return { title: t.fallbackTitle };

  const parts = [
    t.won(formatCurrency(c.totalValuePHP), c.totalContracts.toLocaleString('en-PH')),
    t.avgDone(Math.round(c.avgProgress)),
    t.cancelled(c.terminatedCount.toLocaleString('en-PH')),
  ];
  const description = `${parts.join(' · ')}.${c.revoked ? t.revoked : ''}`;
  return {
    title: `${c.name} | MapaTunAI`,
    alternates: alternatesFor(await getLang(), `/contractors/${encodeURIComponent(c.id)}`),
    description,
    openGraph: { title: c.name, description, type: 'profile', siteName: 'MapaTunAI' },
    twitter: { card: 'summary_large_image', title: c.name, description },
  };
}

export default function ContractorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
