import { ArrowRight } from 'lucide-react';
import { ButtonLink } from '@/components/ui';
import { getDataStatus, type DataStatus } from '@/lib/data-status';
import { coverageGaps, coverageShare } from '@/lib/data-gaps';
import { formatDate } from '@/lib/format';
import { getDict, getLang } from '@/i18n/server';

const n = (v: number) => v.toLocaleString('en-PH');

/**
 * Where the figures come from and what DPWH's records leave out: the short
 * version of /data, so a reader can judge the numbers before trusting them.
 */
export async function AboutData() {
  const dict = await getDict();
  const t = dict.data;
  const more = dict.landing.aboutData.more;
  const lang = await getLang();

  let status: DataStatus | null = null;
  try {
    status = await getDataStatus();
  } catch {
    // The database is unreachable: keep the source and the link, drop the figures.
  }
  const lastGood = status?.runs.find((r) => r.status === 'SUCCEEDED');

  return (
    <section aria-labelledby="about-data-title" className="border-b border-line bg-record-50">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
        <div className="min-w-0">
          <h2 id="about-data-title" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {t.title}
          </h2>
          <p className="mt-3 max-w-[65ch] text-base leading-relaxed text-ink-muted">{t.body}</p>

          <h3 className="mt-8 text-base font-semibold text-record-ink">{t.sourceTitle}</h3>
          <p className="mt-2 max-w-[65ch] leading-relaxed text-ink-muted">
            {t.sourceBefore}{' '}
            <a href="https://transparency.dpwh.gov.ph" className="font-semibold text-accent underline underline-offset-2" rel="noopener">
              {t.sourceLink}
            </a>
            .
          </p>
          <p className="mt-3 max-w-[65ch] leading-relaxed text-ink-muted">{t.reports}</p>
          {lastGood?.finishedAt && (
            <p className="mt-3 text-sm text-ink-muted">
              <span className="font-semibold text-ink">{t.stats.lastImport}:</span> {formatDate(lastGood.finishedAt, lang)}
            </p>
          )}

          <ButtonLink href="/data" className="mt-8">
            {more} <ArrowRight className="size-4" aria-hidden="true" />
          </ButtonLink>
        </div>

        <div className="min-w-0 rounded-xl border border-line bg-surface p-5 sm:p-7">
          <h3 className="text-lg font-bold text-ink">{t.gapsTitle}</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{t.gapsBody}</p>
          {status && (
            <ul className="mt-5 divide-y divide-line">
              {coverageGaps(t, status.coverage).map((g) => {
                const pct = g.of > 0 ? (g.have / g.of) * 100 : 0;
                return (
                  <li key={g.key} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                      <p className="font-semibold text-ink">{g.what}</p>
                      <p className="tabular shrink-0 text-right text-sm text-ink-muted">
                        <span className="font-bold text-record-ink">{coverageShare(t, g.have, g.of)}</span>
                        {t.ofUnit(g.unit)}
                      </p>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-record"
                        style={{ width: g.have > 0 ? `max(${pct.toFixed(1)}%, 4px)` : 0 }}
                      />
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {g.effect} <span className="tabular whitespace-nowrap text-ink-subtle">({t.nOf(n(g.have), n(g.of))})</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-5 border-t border-line pt-4 text-xs text-ink-subtle">{t.disclaimer}</p>
        </div>
      </div>
    </section>
  );
}
