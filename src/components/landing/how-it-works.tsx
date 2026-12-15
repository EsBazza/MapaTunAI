import { FileText, Satellite, Users, type LucideIcon } from 'lucide-react';
import { MAX_REVIEW_RADIUS_KM } from '@/lib/geo';
import { getDict } from '@/i18n/server';
import { SOURCE_TONE, type Source } from './source-tone';

const SOURCES: { icon: LucideIcon; source: Source }[] = [
  { icon: FileText, source: 'record' },
  { icon: Users, source: 'people' },
  { icon: Satellite, source: 'satellite' },
];

/** The three sources every project page puts side by side, in one short row. */
export async function HowItWorks() {
  const t = (await getDict()).landing.how;
  return (
    <section aria-labelledby="how-title" className="border-b border-line bg-surface">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <h2 id="how-title" className="text-2xl tracking-tight text-ink sm:text-3xl">
          {t.title}
        </h2>
        <p className="mt-2 max-w-[60ch] text-base leading-relaxed text-ink-muted">{t.body}</p>

        <ol className="mt-8 grid gap-6 sm:grid-cols-3 sm:gap-8">
          {t.items.map(({ title, body }, i) => {
            const { icon: Icon, source } = SOURCES[i];
            const tone = SOURCE_TONE[source];
            return (
              <li key={title} className={`border-t-4 pt-4 ${tone.rule}`}>
                <h3 className={`flex items-center gap-2 text-base font-semibold ${tone.ink}`}>
                  <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
                  {title}
                </h3>
                <p className="mt-1.5 leading-relaxed text-ink-muted">{typeof body === 'function' ? body(MAX_REVIEW_RADIUS_KM) : body}</p>
              </li>
            );
          })}
        </ol>

        <p className="mt-8 text-sm text-ink-muted">{t.note}</p>
      </div>
    </section>
  );
}
