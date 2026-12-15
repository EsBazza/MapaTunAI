import Link from '@/i18n/link';
import { FileText, Satellite, Users, type LucideIcon } from 'lucide-react';
import { MAX_REVIEW_RADIUS_KM } from '@/lib/geo';
import { getDict } from '@/i18n/server';

const ICONS: LucideIcon[] = [FileText, Users, Satellite];

/** The three layers of evidence every project page puts side by side. */
export async function ThreeLayers() {
  const t = (await getDict()).landing.layers;
  return (
    <section aria-labelledby="layers-title" className="border-b border-line bg-canvas">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <h2 id="layers-title" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {t.title}
          </h2>
          <p className="mt-3 max-w-[65ch] text-base leading-relaxed text-ink-muted">{t.body}</p>
        </div>

        <ol className="mt-10 grid gap-x-10 gap-y-10 md:grid-cols-3">
          {t.items.map(({ source, title, body, limit }, i) => {
            const Icon = ICONS[i];
            return (
            <li key={source} className="border-t-2 border-ink pt-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
                <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
                <span>
                  <span className="tabular">{t.layer(i + 1)}</span> · {source}
                </span>
              </p>
              <h3 className="mt-3 text-lg font-bold text-ink">{title}</h3>
              <p className="mt-2 leading-relaxed text-ink-muted">{typeof body === 'function' ? body(MAX_REVIEW_RADIUS_KM) : body}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                <span className="font-semibold text-ink">{t.limits}</span>
                {limit}
              </p>
            </li>
            );
          })}
        </ol>

        <p className="mt-10 text-sm text-ink-muted">
          <Link href="/data" className="font-semibold text-accent underline underline-offset-2">
            {t.aboutLink}
          </Link>{' '}
          {t.aboutRest}
        </p>
      </div>
    </section>
  );
}
