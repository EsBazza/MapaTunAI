import type { Metadata } from 'next';
import { formatCurrency } from '@/lib/format';
import { getShareSummary } from './share-data';
import { getDict, getLang } from '@/i18n/server';
import { alternatesFor } from '@/i18n/config';
import { WARNING_LABELS } from '@/lib/ai-summary';

type Props = { params: Promise<{ id: string }> };

/**
 * Title and description for search results and link previews
 * (Facebook, Messenger, Viber). The share image comes from opengraph-image.tsx.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const s = await getShareSummary(id);
  const lang = await getLang();
  const t = (await getDict()).project;

  if (!s) {
    return { title: t.meta.fallbackTitle(id), description: t.meta.fallbackDescription };
  }

  const money = s.paidPct === null ? t.money.workOnly(s.workPct) : t.money.both(s.paidPct, s.workPct);
  const place = `${s.placeName}${s.approximate ? t.meta.approximate : ''}`;
  const description = t.meta.description(place, formatCurrency(s.budgetPHP), money, WARNING_LABELS[lang][s.warningLevel]);
  const title = `${s.title} | MapaTunAI`;

  return {
    title,
    description,
    alternates: alternatesFor(lang, `/projects/${encodeURIComponent(s.id)}`),
    openGraph: { title: s.title, description, type: 'article', siteName: 'MapaTunAI' },
    twitter: { card: 'summary_large_image', title: s.title, description },
  };
}

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  return children;
}
