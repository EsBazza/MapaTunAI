import { SearchX } from 'lucide-react';
import { ButtonLink, EmptyState } from '@/components/ui';

export default function ProjectNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
      <EmptyState
        icon={SearchX}
        title="We couldn't find this project"
        actions={
          <>
            <ButtonLink href="/search">Search projects</ButtonLink>
            <ButtonLink href="/map" variant="secondary">
              Open the map
            </ButtonLink>
          </>
        }
      >
        It may not be in the DPWH records we have, or the contract ID in the link is wrong. New projects are added when
        the records are next updated.
      </EmptyState>
    </div>
  );
}
