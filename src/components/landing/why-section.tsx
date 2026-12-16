import type { CSSProperties } from 'react';
import Link from '@/i18n/link';
import { ArrowRight } from 'lucide-react';
import { getDict, getLang } from '@/i18n/server';
import { NewsCard } from '@/components/news/in-news';
import { homeNews } from '@/lib/news';

/** What the site is for, in plain words, and the three questions it helps answer. */
export async function WhySection() {
  const dict = await getDict();
  const lang = await getLang();
  const t = dict.landing.why;
  const news = homeNews();
  return (
    <section aria-labelledby="why-title" className="border-b border-line bg-canvas">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
        <div className="reveal min-w-0">
          <p className="text-sm font-semibold text-accent">{t.eyebrow}</p>
          <h2 id="why-title" className="mt-2 text-3xl font-bold leading-tight tracking-tight text-ink text-balance sm:text-4xl">
            {t.title}
          </h2>
          {t.body.map((p) => (
            <p key={p.slice(0, 24)} className="mt-4 max-w-[62ch] text-base leading-relaxed text-ink-muted sm:text-lg">
              {p}
            </p>
          ))}
        </div>

        <ul className="grid content-start gap-3">
          {t.questions.map((q, i) => (
            <li key={q.title} className="reveal" style={{ '--reveal-delay': `${i * 70}ms` } as CSSProperties}>
              <Link
                href={q.href}
                className="lift group block rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] hover:border-accent-200"
              >
                <h3 className="text-lg font-semibold text-ink">{q.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">{q.body}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent">
                  {q.link}
                  <ArrowRight className="nudge size-4" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {news.length > 0 && (
          <div className="min-w-0 lg:col-span-2">
            <h3 className="reveal text-xl font-semibold tracking-tight text-ink">{dict.common.news.title}</h3>
            <p className="reveal mt-1 max-w-[70ch] text-sm leading-relaxed text-ink-muted">{dict.common.news.homeIntro}</p>
            <ul className="mt-5 grid gap-3 md:grid-cols-3">
              {news.map((item, i) => (
                <li key={item.id} className="reveal" style={{ '--reveal-delay': `${i * 70}ms` } as CSSProperties}>
                  <NewsCard item={item} lang={lang} t={dict.common.news} level={4} showRecord />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
