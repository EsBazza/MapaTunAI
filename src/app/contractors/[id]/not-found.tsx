import { SearchX } from 'lucide-react';
import { ButtonLink, EmptyState } from '@/components/ui';

export default function ContractorNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
      <EmptyState icon={SearchX} title="We couldn't find this contractor" actions={<ButtonLink href="/contractors">See all contractors</ButtonLink>}>
        The link may be old: companies are matched again with every DPWH update. Search the list by name or PCAB licence
        number instead.
      </EmptyState>
    </div>
  );
}
