import { SearchX } from 'lucide-react';
import { ButtonLink, EmptyState } from '@/components/ui';
import { getDict } from '@/i18n/server';

export default async function ProjectNotFound() {
  const t = (await getDict()).project.notFound;
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
      <EmptyState
        icon={SearchX}
        title={t.title}
        actions={
          <>
            <ButtonLink href="/search">{t.search}</ButtonLink>
            <ButtonLink href="/map" variant="secondary">
              {t.map}
            </ButtonLink>
          </>
        }
      >
        {t.body}
      </EmptyState>
    </div>
  );
}
