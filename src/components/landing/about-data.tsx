import { ArrowRight } from 'lucide-react';
import { ButtonLink } from '@/components/ui';
import { getDataStatus, type DataStatus } from '@/lib/data-status';
import { coverageGaps, coverageShare } from '@/lib/data-gaps';
import { formatDate } from '@/lib/format';
import { getDict, getLang } from '@/i18n/server';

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
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
        <div className="min-w-0">
          <h2 id="about-data-title" className="text-2xl tracking-tight text-ink sm:text-3xl">
            {t.title}
          </h2>
          <p className="mt-2 max-w-[60ch] leading-relaxed text-ink-muted">
            {t.sourceBefore}{' '}
            <a href="https://transparency.dpwh.gov.ph" className="font-semibold text-accent underline underline-offset-2" rel="noopener">
              {t.sourceLink}
            </a>
            .
          </p>
          {lastGood?.finishedAt && (
            <p className="mt-2 text-sm text-ink-muted">
              <span className="font-semibold text-ink">{t.stats.lastImport}:</span> {formatDate(lastGood.finishedAt, lang)}
            </p>
          )}
          <ButtonLink href="/data" variant="secondary" className="mt-6">
            {more} <ArrowRight className="size-4" aria-hidden="true" />
          </ButtonLink>
        </div>

        {status && (
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-record-ink">{t.gapsTitle}</h3>
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-surface">
              {coverageGaps(t, status.coverage)
                .slice(0, 3)
                .map((g) => (
                  <li key={g.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3">
                    <span className="text-[15px] text-ink">{g.what}</span>
                    <span className="tabular shrink-0 text-sm text-ink-muted">
                      <span className="font-bold text-record-ink">{coverageShare(t, g.have, g.of)}</span>
                      {t.ofUnit(g.unit)}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
