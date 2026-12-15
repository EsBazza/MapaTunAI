'use client';

import { useState } from 'react';
import { useDict, useRouter } from '@/i18n/client';
import Link from '@/i18n/link';
import { LocateFixed, Search } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui';

/** The landing page's primary action: find a project by place, name or contract ID. Sits on the navy hero. */
export function HeroSearch() {
  const router = useRouter();
  const t = useDict().landing.search;
  const [q, setQ] = useState('');

  return (
    <div className="space-y-3">
      <form
        role="search"
        data-guide="home-search"
        onSubmit={(e) => {
          e.preventDefault();
          const query = q.trim();
          router.push(query ? `/search?q=${encodeURIComponent(query)}` : '/search');
        }}
        className="flex gap-2"
      >
        <label htmlFor="hero-q" className="sr-only">
          {t.label}
        </label>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
          <input
            id="hero-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.placeholder}
            enterKeyHint="search"
            autoComplete="off"
            className="min-h-12 w-full rounded-lg border border-transparent bg-surface pl-11 pr-3 text-base text-ink shadow-[0_1px_2px_rgb(1_20_56/0.3)] placeholder:text-ink-subtle focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/60"
          />
        </div>
        <Button type="submit" variant="amber" size="lg" className="max-sm:px-4">
          <span className="max-sm:sr-only">{t.button}</span>
          <Search className="size-5 sm:hidden" aria-hidden="true" />
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-on-navy-muted">
        <ButtonLink href="/map?near=1" variant="outline-inverse" size="sm" data-guide="home-near">
          <LocateFixed className="size-4 text-amber" aria-hidden="true" />
          {t.nearMe}
        </ButtonLink>
        <span>
          {t.orTry}{' '}
          <Link className="font-semibold text-amber-soft underline-offset-2 hover:underline" href="/search?q=Bulacan">
            Bulacan
          </Link>
          ,{' '}
          <Link className="font-semibold text-amber-soft underline-offset-2 hover:underline" href={`/search?q=${encodeURIComponent(t.exampleFloodQuery)}`}>
            {t.exampleFlood}
          </Link>
        </span>
      </div>
    </div>
  );
}
