import { SearchX } from 'lucide-react';
import { ButtonLink, EmptyState } from '@/components/ui';

export default function AreaNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
      <EmptyState icon={SearchX} title="We couldn't find this area" actions={<ButtonLink href="/areas">See all areas</ButtonLink>}>
        The name in the link may be spelled differently from DPWH&rsquo;s records. Pick the region or province from the list
        instead.
      </EmptyState>
    </div>
  );
}
