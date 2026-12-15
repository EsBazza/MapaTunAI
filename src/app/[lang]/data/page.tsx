import type { Metadata } from 'next';
import { StatList } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { getDataStatus, type DataCoverage } from '@/lib/data-status';
import { getDict, getLang } from '@/i18n/server';
import { alternatesFor, intlLocale, type Lang } from '@/i18n/config';
import type { DataDict } from '@/i18n/dictionaries/data';

export async function generateMetadata(): Promise<Metadata> {
  const t = (await getDict()).data;
  return { title: t.metaTitle, description: t.metaDescription, alternates: alternatesFor(await getLang(), '/data') };
}

// The sync refreshes this through /api/revalidate; this is the fallback.
export const revalidate = 21600;

const n = (v: number) => v.toLocaleString('en-PH');
function share(t: DataDict, part: number, whole: number) {
  if (whole <= 0) return '–';
  const pct = (part / whole) * 100;
  if (part > 0 && pct < 1) return t.under1;
  if (part < whole && pct > 99) return t.over99;
  return `${Math.round(pct)}%`;
}

function dateTime(iso: string, lang: Lang) {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
  }).format(new Date(iso));
}

function gaps(t: DataDict, c: DataCoverage) {
  return [
    { ...t.gaps.payment, have: c.withPayment, of: c.projects },
    { ...t.gaps.target, have: c.ongoingWithTargetDate, of: c.ongoing },
    { ...t.gaps.bidding, have: c.withBidders, of: c.projects },
    { ...t.gaps.location, have: c.exactPins, of: c.projects },
  ];
}

export default async function DataPage() {
  const { runs, coverage } = await getDataStatus();
  const lastGood = runs.find((r) => r.status === 'SUCCEEDED');
  const lang = await getLang();
  const t = (await getDict()).data;

  return (
    <div className="bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-8 sm:py-8">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{t.title}</h1>
          <p className="mt-1 text-base text-ink-muted">{t.body}</p>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-10 px-4 py-8 sm:px-8">
        <StatList
          stats={[
            { label: t.stats.projects, value: n(coverage.projects), note: lastGood?.sourceTotal ? t.stats.dpwhLists(n(lastGood.sourceTotal)) : undefined },
            {
              label: t.stats.lastImport,
              value: lastGood?.finishedAt ? formatDate(lastGood.finishedAt, lang) : '–',
              note: lastGood?.finishedAt ? dateTime(lastGood.finishedAt, lang) : t.stats.notYetRun,
            },
            { label: t.stats.updated, value: t.stats.nightly, note: t.stats.time },
          ]}
        />

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">{t.sourceTitle}</h2>
          <p className="text-base leading-relaxed text-ink-muted">
            {t.sourceBefore}{' '}
            <a href="https://transparency.dpwh.gov.ph" className="text-accent underline underline-offset-2" rel="noopener">
              {t.sourceLink}
            </a>
            {t.sourceAfter}
          </p>
          <p className="text-base leading-relaxed text-ink-muted">{t.reports}</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">{t.gapsTitle}</h2>
          <p className="text-base leading-relaxed text-ink-muted">{t.gapsBody}</p>
          <ul className="divide-y divide-line border-y border-line">
            {gaps(t, coverage).map((g) => (
              <li key={g.what} className="grid gap-1 py-4 sm:grid-cols-[1fr_auto] sm:gap-x-6">
                <p className="font-semibold text-ink">{g.what}</p>
                <p className="tabular text-sm text-ink-muted sm:row-span-2 sm:text-right">
                  <span className="font-semibold text-ink">{share(t, g.have, g.of)}</span>
                  {t.ofUnit(g.unit)}
                  <span className="block text-xs text-ink-subtle">{t.nOf(n(g.have), n(g.of))}</span>
                </p>
                <p className="text-sm text-ink-muted">{g.effect}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 id="imports-title" className="text-lg font-semibold text-ink">{t.importsTitle}</h2>
          {runs.length === 0 ? (
            <p className="text-base text-ink-muted">
              {t.noImports}
            </p>
          ) : (
            <div
              role="region"
              aria-labelledby="imports-title"
              tabIndex={0}
              className="overflow-x-auto rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-ink-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">{t.cols.started}</th>
                    <th scope="col" className="py-2 pr-4 font-medium">{t.cols.result}</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">{t.cols.new}</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">{t.cols.changed}</th>
                    <th scope="col" className="py-2 text-right font-medium">{t.cols.missing}</th>
                  </tr>
                </thead>
                <tbody className="tabular divide-y divide-line">
                  {runs.map((r) => (
                    <tr key={r.startedAt}>
                      <td className="whitespace-nowrap py-2 pr-4 text-ink">{dateTime(r.startedAt, lang)}</td>
                      <td className="py-2 pr-4 text-ink-muted">
                        {t.results[r.status]}
                        {r.baseline && r.status === 'SUCCEEDED' ? t.firstImport : ''}
                      </td>
                      <td className="py-2 pr-4 text-right text-ink">{n(r.inserted)}</td>
                      <td className="py-2 pr-4 text-right text-ink">{n(r.changed)}</td>
                      <td className="py-2 text-right text-ink">{n(r.missing)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-xs text-ink-subtle">{t.disclaimer}</p>
      </div>
    </div>
  );
}
