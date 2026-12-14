import type { Metadata } from 'next';
import { StatList } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { getDataStatus, type DataCoverage, type ImportRun } from '@/lib/data-status';

export const metadata: Metadata = {
  title: 'About the data · MapaTunAI',
  description: 'Where the figures on MapaTunAI come from, when they were last updated, and what DPWH’s public records leave out.',
};

// The sync refreshes this through /api/revalidate; this is the fallback.
export const revalidate = 21600;

const n = (v: number) => v.toLocaleString('en-PH');
function share(part: number, whole: number) {
  if (whole <= 0) return '–';
  const pct = (part / whole) * 100;
  if (part > 0 && pct < 1) return 'Under 1%';
  if (part < whole && pct > 99) return 'Over 99%';
  return `${Math.round(pct)}%`;
}

function dateTime(iso: string) {
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
  }).format(new Date(iso));
}

const RESULT: Record<ImportRun['status'], string> = { SUCCEEDED: 'Completed', FAILED: 'Failed', RUNNING: 'Running' };

function gaps(c: DataCoverage) {
  return [
    {
      what: 'Amount paid so far',
      have: c.withPayment,
      of: c.projects,
      unit: 'projects',
      effect: 'Project pages say “Not published” and don’t compare money with progress.',
    },
    {
      what: 'Target completion date, for work still going on',
      have: c.ongoingWithTargetDate,
      of: c.ongoing,
      unit: 'on-going projects',
      effect: 'We can’t tell whether on-going work is late, so we don’t flag it as late.',
    },
    {
      what: 'Bidding results',
      have: c.withBidders,
      of: c.projects,
      unit: 'projects',
      effect: 'Warning signs about bidding wait until this is published.',
    },
    {
      what: 'Exact location',
      have: c.exactPins,
      of: c.projects,
      unit: 'projects',
      effect: 'The rest are placed by their district office or by place names in the title, and marked approximate.',
    },
  ];
}

export default async function DataPage() {
  const { runs, coverage } = await getDataStatus();
  const lastGood = runs.find((r) => r.status === 'SUCCEEDED');

  return (
    <div className="bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-8 sm:py-8">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">About the data</h1>
          <p className="mt-1 text-base text-ink-muted">
            Where the figures on this site come from, when they were last updated, and what DPWH’s public records leave out.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-10 px-4 py-8 sm:px-8">
        <StatList
          stats={[
            { label: 'Projects', value: n(coverage.projects), note: lastGood?.sourceTotal ? `DPWH lists ${n(lastGood.sourceTotal)}` : undefined },
            {
              label: 'Last import',
              value: lastGood?.finishedAt ? formatDate(lastGood.finishedAt) : '–',
              note: lastGood?.finishedAt ? dateTime(lastGood.finishedAt) : 'Not yet run',
            },
            { label: 'Updated', value: 'Nightly', note: '2:00 a.m. Philippine time' },
          ]}
        />

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">Where it comes from</h2>
          <p className="text-base leading-relaxed text-ink-muted">
            Every project comes from the public project list on DPWH’s{' '}
            <a href="https://transparency.dpwh.gov.ph" className="text-accent underline underline-offset-2" rel="noopener">
              Transparency Portal
            </a>
            . Each night we download the whole list and record what changed: new projects, progress, status, budget and dates.
            Projects DPWH later removes from the list stay here, marked as no longer listed.
          </p>
          <p className="text-base leading-relaxed text-ink-muted">
            Citizen reports come from people who confirmed their phone number by SMS. They are their own accounts.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">What the records leave out</h2>
          <p className="text-base leading-relaxed text-ink-muted">
            DPWH’s public list is missing some details. Where a detail is missing, we say so instead of guessing.
          </p>
          <ul className="divide-y divide-line border-y border-line">
            {gaps(coverage).map((g) => (
              <li key={g.what} className="grid gap-1 py-4 sm:grid-cols-[1fr_auto] sm:gap-x-6">
                <p className="font-semibold text-ink">{g.what}</p>
                <p className="tabular text-sm text-ink-muted sm:row-span-2 sm:text-right">
                  <span className="font-semibold text-ink">{share(g.have, g.of)}</span> of {g.unit}
                  <span className="block text-xs text-ink-subtle">
                    {n(g.have)} of {n(g.of)}
                  </span>
                </p>
                <p className="text-sm text-ink-muted">{g.effect}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 id="imports-title" className="text-lg font-semibold text-ink">Recent imports</h2>
          {runs.length === 0 ? (
            <p className="text-base text-ink-muted">
              The nightly import hasn’t run yet. The figures on this site come from an earlier one-time import.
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
                    <th scope="col" className="py-2 pr-4 font-medium">Started</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Result</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">New</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">Changed</th>
                    <th scope="col" className="py-2 text-right font-medium">No longer listed</th>
                  </tr>
                </thead>
                <tbody className="tabular divide-y divide-line">
                  {runs.map((r) => (
                    <tr key={r.startedAt}>
                      <td className="whitespace-nowrap py-2 pr-4 text-ink">{dateTime(r.startedAt)}</td>
                      <td className="py-2 pr-4 text-ink-muted">
                        {RESULT[r.status]}
                        {r.baseline && r.status === 'SUCCEEDED' ? ' (first import)' : ''}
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

        <p className="text-xs text-ink-subtle">A missing detail in a record is not by itself a sign of wrongdoing.</p>
      </div>
    </div>
  );
}
