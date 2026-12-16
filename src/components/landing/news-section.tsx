import type { CSSProperties } from 'react';
import Link from '@/i18n/link';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { NewsCard } from '@/components/news/in-news';
import { featuredNews, featuredProjectIds } from '@/lib/news';
import { getNewsProjects, type NewsProject } from '@/lib/news-projects';
import { formatCurrency, readableCase } from '@/lib/format';
import { statusLabel } from '@/i18n/terms';
import { getDict, getLang } from '@/i18n/server';
import type { Dictionary } from '@/i18n/dictionaries';
import type { NewsItem } from '@/data/news';

function warnings(p: NewsProject, t: Dictionary['terms']): string[] {
  const out: string[] = [];
  if (p.flagOverpaid) out.push(t.flags.overpaid);
  if (p.flagStalled) out.push(t.flags.stalled);
  if (p.flagOverdue) out.push(t.flags.overdue);
  if (p.flagNeverStarted) out.push(t.flags.neverStarted);
  return out;
}

/** The projects a report names, each opening its page: the record, photos from above and residents' reports. */
function ReportProjects({ ids, byId, dict }: { ids: string[]; byId: Map<string, NewsProject>; dict: Dictionary }) {
  const projects = ids.map((id) => byId.get(id)).filter((p): p is NewsProject => p !== undefined);
  if (projects.length === 0) return null;
  const t = dict.common.news;
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">{t.projectsIn}</p>
      <ul className="mt-1 divide-y divide-line">
        {projects.map((p) => {
          const signs = warnings(p, dict.terms);
          return (
            <li key={p.id}>
              <Link
                href={`/projects/${encodeURIComponent(p.id)}`}
                className="group -mx-2 flex items-start gap-2 rounded-lg px-2 py-2.5 transition-colors duration-150 hover:bg-canvas focus-visible:bg-canvas"
              >
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-3 text-sm font-medium leading-snug text-ink group-hover:text-accent">
                    {readableCase(p.name)}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-muted">
                    {signs.length > 0 && <span className="font-semibold text-signal">{signs.join(' · ')}</span>}
                    <span>{statusLabel(dict.terms, p.status)}</span>
                    <span className="tabular">{dict.common.rows.done(Math.round(Math.min(Math.max(p.progress, 0), 100)))}</span>
                    <span className="tabular font-semibold text-ink">{formatCurrency(p.budgetPHP)}</span>
                    <span className="tabular">{p.id}</span>
                  </span>
                </span>
                <ChevronRight className="mt-0.5 size-4 shrink-0 text-ink-subtle group-hover:text-accent" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Cards({
  items,
  byId,
  dict,
  lang,
  reveal = true,
}: {
  items: NewsItem[];
  byId: Map<string, NewsProject>;
  dict: Dictionary;
  lang: 'en' | 'fil';
  /** Fade in on scroll. Off for cards inside the closed disclosure: they appear when it opens. */
  reveal?: boolean;
}) {
  return (
    <ul className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item, i) => (
        <li
          key={item.id}
          className={reveal ? 'reveal h-full' : 'h-full'}
          style={reveal ? ({ '--reveal-delay': `${(i % 3) * 70}ms` } as CSSProperties) : undefined}
        >
          <NewsCard item={item} lang={lang} t={dict.common.news} level={3}>
            <ReportProjects ids={item.about.projects ?? []} byId={byId} dict={dict} />
          </NewsCard>
        </li>
      ))}
    </ul>
  );
}

/**
 * Featured news on the home page: reports on projects under investigation, each with the
 * projects it names, so a reader can go from the headline straight to the record.
 */
export async function NewsSection() {
  const [dict, lang] = await Promise.all([getDict(), getLang()]);
  const { shown, more } = featuredNews();
  if (shown.length === 0) return null;
  const projects = await getNewsProjects(featuredProjectIds());
  const byId = new Map(projects.map((p) => [p.id, p]));
  const t = dict.common.news;

  return (
    <section aria-labelledby="news-title" className="border-b border-line bg-sunken/50">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <div data-guide="home-news" className="reveal max-w-3xl">
          <p className="text-sm font-semibold text-accent">{t.homeEyebrow}</p>
          <h2 id="news-title" className="mt-2 text-3xl font-bold leading-tight tracking-tight text-ink text-balance sm:text-4xl">
            {t.homeTitle}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-muted">{t.homeIntro}</p>
        </div>

        <div className="mt-8">
          <Cards items={shown} byId={byId} dict={dict} lang={lang} />
        </div>

        {more.length > 0 && (
          // Native disclosure: works without JavaScript, and the browser's find-in-page can open it.
          <details className="group/more mt-4">
            <summary className="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 rounded-full border border-line bg-surface px-5 text-sm font-semibold text-ink shadow-[var(--shadow-card)] hover:border-accent-200 [&::-webkit-details-marker]:hidden">
              {t.more(more.length)}
              <ChevronDown className="size-4 transition-transform duration-200 group-open/more:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-4">
              <Cards items={more} byId={byId} dict={dict} lang={lang} reveal={false} />
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
