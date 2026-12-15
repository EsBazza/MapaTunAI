'use client';

import { useState } from 'react';
import Link from '@/i18n/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Camera, FileText, Satellite } from 'lucide-react';
import { Badge, ButtonLink } from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/format';
import { useDict, useLang } from '@/i18n/client';
import { SOURCE_TONE, type Source } from './source-tone';
import { statusLabel } from '@/i18n/terms';

interface FeaturedProject {
  id: string;
  name: string;
  status: string;
  budgetPHP: number;
  progress: number;
  startDate: string | null;
  completionDate: string | null;
  reportCount: number;
  location?: { label: string; exactPin: boolean };
}

/**
 * A live example, not a staged one: the largest road contract with an exact
 * pin whose record shows an ongoing project with no work done yet.
 */
function useFeaturedProject() {
  return useQuery<FeaturedProject | null>({
    queryKey: ['featured-project'],
    queryFn: async () => {
      const res = await fetch('/api/projects?flag=neverStarted&location=exact&category=Road&limit=1&sort=budgetPHP');
      if (!res.ok) throw new Error('Could not load an example project');
      const body = (await res.json()) as { projects: FeaturedProject[] };
      return body.projects[0] ?? null;
    },
    staleTime: 10 * 60_000,
  });
}

function SourceColumn({
  icon: Icon,
  tone,
  title,
  source,
  children,
}: {
  icon: typeof FileText;
  tone: Source;
  title: string;
  source: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 border-t-4 p-5 sm:p-6 ${SOURCE_TONE[tone].rule}`}>
      <header>
        <h3 className={`flex items-center gap-2 text-base font-semibold ${SOURCE_TONE[tone].ink}`}>
          <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
          {title}
        </h3>
        <p className="text-xs text-ink-subtle">{source}</p>
      </header>
      {children}
    </section>
  );
}

function LatestPhoto({ id }: { id: string }) {
  const t = useDict().landing.featured;
  const [state, setState] = useState<'loading' | 'ok' | 'failed'>('loading');
  if (state === 'failed') {
    return <p className="text-sm text-ink-muted">{t.satFailed}</p>;
  }
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-sunken">
      {state === 'loading' && <div className="shimmer absolute inset-0" aria-hidden="true" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- same-origin API image, sized server-side */}
      <img
        src={`/api/projects/${encodeURIComponent(id)}/satellite?when=latest`}
        alt={t.satAlt}
        loading="lazy"
        decoding="async"
        onLoad={() => setState('ok')}
        onError={() => setState('failed')}
        className={`h-full w-full object-cover transition-opacity duration-200 ${state === 'ok' ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}

export function FeaturedProjectSection() {
  const { data: project, isLoading, isError } = useFeaturedProject();
  const dict = useDict();
  const t = dict.landing.featured;
  const terms = dict.terms;
  const lang = useLang();
  if (isError || (!isLoading && !project)) return null;

  return (
    <section aria-labelledby="example-title" className="border-b border-line bg-canvas">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <h2 id="example-title" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {t.title}
          </h2>
          <p className="mt-3 max-w-[65ch] text-base leading-relaxed text-ink-muted">{t.body}</p>
        </div>

        <article className="mt-8 overflow-hidden rounded-xl border border-line bg-surface">
          <header className="border-b border-line p-5 sm:p-6">
            {project ? (
              <>
                <p className="text-sm text-ink-muted">
                  {project.location?.label} · {t.contract} <span className="font-mono text-[0.95em]">{project.id}</span>
                </p>
                <h3 className="mt-1 text-lg font-semibold leading-snug text-ink sm:text-xl">
                  <Link href={`/projects/${encodeURIComponent(project.id)}`} className="hover:text-accent hover:underline">
                    {project.name}
                  </Link>
                </h3>
              </>
            ) : (
              <div className="space-y-2" aria-hidden="true">
                <div className="shimmer h-4 w-48 rounded" />
                <div className="shimmer h-6 w-3/4 rounded" />
              </div>
            )}
          </header>

          <div className="grid divide-line md:grid-cols-3 md:divide-x">
            <SourceColumn icon={FileText} tone="record" title={t.recordTitle} source={t.recordSource}>
              {project ? (
                <>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div>
                      <dt className="text-ink-subtle">{t.amount}</dt>
                      <dd className="tabular font-semibold text-ink">{formatCurrency(project.budgetPHP)}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-subtle">{t.status}</dt>
                      <dd className="font-semibold text-ink">{statusLabel(terms, project.status)}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-subtle">{t.workDone}</dt>
                      <dd className="tabular font-semibold text-signal">{Math.round(project.progress)}%</dd>
                    </div>
                    <div>
                      <dt className="text-ink-subtle">{t.started}</dt>
                      <dd className="font-semibold text-ink">{formatDate(project.startDate, lang)}</dd>
                    </div>
                  </dl>
                  <Badge tone="warning" className="self-start">
                    {t.warning}
                  </Badge>
                </>
              ) : (
                <div className="shimmer h-28 rounded-lg" aria-hidden="true" />
              )}
            </SourceColumn>

            <SourceColumn icon={Satellite} tone="satellite" title={t.satTitle} source="Esri World Imagery Wayback">
              {project ? <LatestPhoto id={project.id} /> : <div className="shimmer aspect-[4/3] rounded-lg" aria-hidden="true" />}
              <p className="text-sm text-ink-muted">{t.satNote}</p>
            </SourceColumn>

            <SourceColumn icon={Camera} tone="people" title={t.peopleTitle} source={t.peopleSource}>
              {project ? (
                <p className="text-sm leading-relaxed text-ink-muted">
                  {project.reportCount > 0 ? (
                    <>
                      <strong className="text-ink">{project.reportCount.toLocaleString('en-PH')}</strong>{' '}
                      {t.reports(project.reportCount)} {t.reportsRest}
                    </>
                  ) : (
                    <>{t.noReports}</>
                  )}
                </p>
              ) : (
                <div className="shimmer h-16 rounded-lg" aria-hidden="true" />
              )}
            </SourceColumn>
          </div>

          {project && (
            <footer className="flex flex-col gap-3 border-t border-line bg-canvas/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <p className="text-xs text-ink-subtle">
                {t.disclaimer}
              </p>
              <ButtonLink href={`/projects/${encodeURIComponent(project.id)}`} variant="secondary">
                {t.open} <ArrowRight className="size-4" aria-hidden="true" />
              </ButtonLink>
            </footer>
          )}
        </article>
      </div>
    </section>
  );
}
