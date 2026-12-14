'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Camera, FileText, Satellite } from 'lucide-react';
import { Badge, ButtonLink } from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/format';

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
  title,
  source,
  children,
}: {
  icon: typeof FileText;
  title: string;
  source: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3 p-5 sm:p-6">
      <header>
        <h3 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Icon className="size-4 text-ink-subtle" strokeWidth={1.9} aria-hidden="true" />
          {title}
        </h3>
        <p className="text-xs text-ink-subtle">{source}</p>
      </header>
      {children}
    </section>
  );
}

function LatestPhoto({ id }: { id: string }) {
  const [state, setState] = useState<'loading' | 'ok' | 'failed'>('loading');
  if (state === 'failed') {
    return <p className="text-sm text-ink-muted">No satellite photo could be loaded for this spot right now.</p>;
  }
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-sunken">
      {state === 'loading' && <div className="shimmer absolute inset-0" aria-hidden="true" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- same-origin API image, sized server-side */}
      <img
        src={`/api/projects/${encodeURIComponent(id)}/satellite?when=latest`}
        alt="Latest satellite photo of the recorded project location"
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
  if (isError || (!isLoading && !project)) return null;

  return (
    <section aria-labelledby="example-title" className="border-b border-line bg-canvas">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <h2 id="example-title" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            One project, three sources
          </h2>
          <p className="mt-3 max-w-[65ch] text-base leading-relaxed text-ink-muted">
            Every project page puts the government record next to satellite photos and reports from people nearby. Here
            is a real contract where the record raises a question.
          </p>
        </div>

        <article className="mt-8 overflow-hidden rounded-xl border border-line bg-surface">
          <header className="border-b border-line p-5 sm:p-6">
            {project ? (
              <>
                <p className="text-sm text-ink-muted">
                  {project.location?.label} · Contract <span className="font-mono text-[0.95em]">{project.id}</span>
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

          <div className="grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
            <SourceColumn icon={FileText} title="What the record says" source="DPWH public record">
              {project ? (
                <>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div>
                      <dt className="text-ink-subtle">Contract amount</dt>
                      <dd className="tabular font-semibold text-ink">{formatCurrency(project.budgetPHP)}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-subtle">Status</dt>
                      <dd className="font-semibold text-ink">{project.status}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-subtle">Work done</dt>
                      <dd className="tabular font-semibold text-signal">{Math.round(project.progress)}%</dd>
                    </div>
                    <div>
                      <dt className="text-ink-subtle">Started</dt>
                      <dd className="font-semibold text-ink">{formatDate(project.startDate)}</dd>
                    </div>
                  </dl>
                  <Badge tone="warning" className="self-start">
                    Warning sign: no work recorded yet
                  </Badge>
                </>
              ) : (
                <div className="shimmer h-28 rounded-lg" aria-hidden="true" />
              )}
            </SourceColumn>

            <SourceColumn icon={Satellite} title="What satellite photos show" source="Esri World Imagery Wayback">
              {project ? <LatestPhoto id={project.id} /> : <div className="shimmer aspect-[4/3] rounded-lg" aria-hidden="true" />}
              <p className="text-sm text-ink-muted">Compare the site before and after the start date on the project page.</p>
            </SourceColumn>

            <SourceColumn icon={Camera} title="What people nearby report" source="SMS-verified reporters within 15 km">
              {project ? (
                <p className="text-sm leading-relaxed text-ink-muted">
                  {project.reportCount > 0 ? (
                    <>
                      <strong className="text-ink">{project.reportCount.toLocaleString('en-PH')}</strong>{' '}
                      {project.reportCount === 1 ? 'report' : 'reports'} with photos from the site.
                    </>
                  ) : (
                    <>No reports yet. If you live near this project, you can add the first one with a photo from your phone.</>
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
                A warning sign is a question for the record, not proof of wrongdoing.
              </p>
              <ButtonLink href={`/projects/${encodeURIComponent(project.id)}`} variant="secondary">
                Open the full project <ArrowRight className="size-4" aria-hidden="true" />
              </ButtonLink>
            </footer>
          )}
        </article>
      </div>
    </section>
  );
}
