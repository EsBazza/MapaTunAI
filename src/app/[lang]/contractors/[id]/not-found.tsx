import { SearchX } from 'lucide-react';
import { ButtonLink, EmptyState } from '@/components/ui';
import { getDict } from '@/i18n/server';

export default async function ContractorNotFound() {
  const t = (await getDict()).contractors.notFound;
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
      <EmptyState icon={SearchX} title={t.title} actions={<ButtonLink href="/contractors">{t.all}</ButtonLink>}>
        {t.body}
      </EmptyState>
    </div>
  );
}
