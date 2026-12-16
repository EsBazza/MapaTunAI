import Link from '@/i18n/link';
import { ArrowRight } from 'lucide-react';
import { getDict } from '@/i18n/server';
import { CountryMap } from './ph-3d';

/** The country at a glance: the province columns (3D on large screens, a flat map elsewhere). */
export async function WhereSection() {
  const t = (await getDict()).landing.where;
  return (
    <section aria-labelledby="where-title" className="border-b border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center lg:gap-16">
        <div className="reveal min-w-0">
          <h2 id="where-title" className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {t.title}
          </h2>
          <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-ink-muted sm:text-lg">{t.body}</p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/areas" className="group inline-flex min-h-11 items-center gap-1 font-semibold text-accent">
              {t.areas}
              <ArrowRight className="nudge size-4" aria-hidden="true" />
            </Link>
            <Link href="/map" className="group inline-flex min-h-11 items-center gap-1 font-semibold text-accent">
              {t.map}
              <ArrowRight className="nudge size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div data-guide="home-country" className="mx-auto w-full max-w-xl lg:max-w-none">
          <CountryMap />
        </div>
      </div>
    </section>
  );
}
