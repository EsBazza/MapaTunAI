import type { Metadata } from 'next';
import { formatCurrency } from '@/lib/format';
import { loadContractor } from '@/lib/contractors';

type Props = { params: Promise<{ id: string }> };

/** Title and description for search results and link previews; the image is opengraph-image.tsx. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const c = await loadContractor(decodeURIComponent(id));
  if (!c) return { title: 'Contractor | MapaTunAI' };

  const parts = [
    `Won ${formatCurrency(c.totalValuePHP)} in ${c.totalContracts.toLocaleString('en-PH')} DPWH projects`,
    `${Math.round(c.avgProgress)}% average work done`,
    `${c.terminatedCount.toLocaleString('en-PH')} cancelled`,
  ];
  const description = `${parts.join(' · ')}.${c.revoked ? ' Licence marked revoked.' : ''}`;
  return {
    title: `${c.name} | MapaTunAI`,
    description,
    openGraph: { title: c.name, description, type: 'profile', siteName: 'MapaTunAI' },
    twitter: { card: 'summary_large_image', title: c.name, description },
  };
}

export default function ContractorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
