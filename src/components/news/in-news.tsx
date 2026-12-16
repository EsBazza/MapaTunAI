import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from '@/i18n/link';
import type { NewsItem } from '@/data/news';
import type { CommonDict } from '@/i18n/dictionaries/common';

type Lang = 'en' | 'fil';

/** Dates are calendar days: format them in UTC so server and browser agree in every time zone. */
function day(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'fil' ? 'fil-PH' : 'en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}

/**
 * One article: outlet and date, the outlet's headline as a link out, and our own one-line
 * summary. No hooks, so it renders in server and client trees alike.
 */
export function NewsCard({
  item,
  lang,
  t,
  level = 3,
  showRecord = false,
}: {
  item: NewsItem;
  lang: Lang;
  t: CommonDict['news'];
  level?: 3 | 4;
  /** Away from the project's own page: link to it when the article is about one project. */
  showRecord?: boolean;
}) {
  const record = showRecord && item.about.projects?.length === 1 ? item.about.projects[0] : null;
  const Heading = level === 3 ? 'h3' : 'h4';
  return (
    <article className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-ink-subtle">
        <span className="font-semibold text-ink-muted">{item.outlet}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={item.publishedAt}>{day(item.publishedAt, lang)}</time>
        {item.lang !== lang && (
          <>
            <span aria-hidden="true">·</span>
            <span>{t.inEnglish}</span>
          </>
        )}
      </p>
      <Heading className="mt-1.5 text-base font-semibold leading-snug text-ink">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline underline-offset-2 hover:text-accent hover:underline"
        >
          <span lang={item.lang}>{item.title}</span>
          <ArrowUpRight className="nudge ml-0.5 inline size-4 align-[-2px] text-ink-subtle group-hover:text-accent" aria-hidden="true" />
          <span className="sr-only"> {t.opens}</span>
        </a>
      </Heading>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.note[lang]}</p>
      {record && (
        <Link
          href={`/projects/${encodeURIComponent(record)}`}
          className="group mt-auto inline-flex min-h-10 items-center gap-1 pt-2 text-sm font-semibold text-accent"
        >
          {t.record}
          <ArrowRight className="nudge size-4" aria-hidden="true" />
        </Link>
      )}
    </article>
  );
}

export interface NewsGroup {
  label?: string;
  items: NewsItem[];
}

/** Articles in labelled groups (about this project, its contractor, its area), each a list of cards. */
export function NewsGroups({ groups, lang, t, narrow = false }: { groups: NewsGroup[]; lang: Lang; t: CommonDict['news']; narrow?: boolean }) {
  const shown = groups.filter((g) => g.items.length > 0);
  return (
    <div className="space-y-5">
      {shown.map((g, gi) => (
        <div key={g.label ?? gi} className="space-y-2.5">
          {g.label && <h3 className="text-sm font-semibold text-ink-muted">{g.label}</h3>}
          <ul className={`grid gap-3 ${narrow ? '' : 'md:grid-cols-2'}`}>
            {g.items.map((item) => (
              <li key={item.id}>
                <NewsCard item={item} lang={lang} t={t} level={g.label ? 4 : 3} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
