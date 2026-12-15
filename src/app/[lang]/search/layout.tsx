import type { Metadata } from 'next';
import { getDict, getLang } from '@/i18n/server';
import { alternatesFor } from '@/i18n/config';

/** The page itself is a client component; its title and language links are set here. */
export async function generateMetadata(): Promise<Metadata> {
  const t = (await getDict()).common.pageMeta.search;
  return { title: t.title, description: t.description, alternates: alternatesFor(await getLang(), '/search') };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
