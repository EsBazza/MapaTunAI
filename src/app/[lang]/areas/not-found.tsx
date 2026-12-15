import { SearchX } from 'lucide-react';
import { ButtonLink, EmptyState } from '@/components/ui';
import { getDict } from '@/i18n/server';

export default async function AreaNotFound() {
  const t = (await getDict()).areas.notFound;
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
      <EmptyState icon={SearchX} title={t.title} actions={<ButtonLink href="/areas">{t.all}</ButtonLink>}>
        {t.body}
      </EmptyState>
    </div>
  );
}
