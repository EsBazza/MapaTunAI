'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Building2, Check, ChevronRight, ExternalLink, FileText, Link2, MapPin, Share2 } from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { Badge, Button, ButtonLink, Sheet, StatList, buttonClass } from '@/components/ui';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useProject, type ProjectDetailData } from '@/hooks/use-projects';
import { useProjectReports } from '@/hooks/use-reports';
import { formatCurrency, formatDate, cleanContractorName } from '@/lib/format';
import { dpwhRecordUrl, projectDocuments } from '@/lib/documents';
import { paymentRecorded } from '@/lib/anomaly-flags';
import { locationNote } from '@/lib/location';
import { areaPath } from '@/lib/areas/slug';
import LocateCard from '@/components/locate-flow/LocateCard';
import OverviewTab from './components/OverviewTab';
import CommunityTab from './components/CommunityTab';
import RiskGauge from './components/RiskGauge';
import ProjectTimeline from './components/ProjectTimeline';

type TabType = 'overview' | 'community';
const TABS: TabType[] = ['overview', 'community'];

/* The open tab lives in the URL hash (#community), so links and the back button work. */
const hashListeners = new Set<() => void>();
function subscribeHash(fn: () => void) {
  hashListeners.add(fn);
  window.addEventListener('hashchange', fn);
  return () => {
    hashListeners.delete(fn);
    window.removeEventListener('hashchange', fn);
  };
}
function readHashTab(): TabType {
  const hash = window.location.hash.replace('#', '') as TabType;
  return TABS.includes(hash) ? hash : 'overview';
}

/** Plain-language warning signs from the records. Colour always sits next to text. */
function getFlags(p: ProjectDetailData) {
  const flags: Array<{ label: string; dot: string }> = [];
  if (p.flagOverpaid) flags.push({ label: 'Paid but little work done', dot: 'bg-risk-critical' });
  if (p.flagStalled) flags.push({ label: 'No progress for 6+ months', dot: 'bg-risk-high' });
  if (p.flagOverdue) flags.push({ label: 'Past deadline', dot: 'bg-risk-elevated' });
  if (p.flagNeverStarted) flags.push({ label: 'Hasn’t started', dot: 'bg-ink-subtle' });
  if (p.flagPaymentPending) flags.push({ label: 'Payment not yet released', dot: 'bg-navy-300' });
  return flags;
}

/* ------------------------------------------------------------------ */
/* Share: the phone's own share sheet when there is one, else a sheet  */
/* ------------------------------------------------------------------ */

function ShareButton({ title }: { title: string }) {
  const isTouch = useMediaQuery('(pointer: coarse)', false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');

  const url = () => window.location.href.split('#')[0];
  const text = `${title}: budget, work done, and what citizens report.`;

  const onClick = async () => {
    if (isTouch && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url: url() });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    setOpen(true);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopied('copied');
    } catch {
      setCopied('failed');
    }
    setTimeout(() => setCopied('idle'), 2200);
  };

  const enc = encodeURIComponent;
  const targets = open
    ? [
        { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url())}` },
        ...(isTouch
          ? [
              { label: 'Messenger', href: `fb-messenger://share/?link=${enc(url())}` },
              { label: 'Viber', href: `viber://forward?text=${enc(`${text} ${url()}`)}` },
            ]
          : []),
      ]
    : [];

  return (
    <>
      <Button variant="secondary" onClick={onClick}>
        <Share2 className="size-4" aria-hidden="true" /> Share
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Share this project" description={title}>
        <ul className="-mx-2 space-y-1">
          <li>
            <button
              type="button"
              onClick={copy}
              className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left text-base font-medium text-ink hover:bg-sunken"
            >
              {copied === 'copied' ? (
                <Check className="size-5 text-ok" aria-hidden="true" />
              ) : (
                <Link2 className="size-5 text-accent" aria-hidden="true" />
              )}
              <span aria-live="polite">
                {copied === 'copied' ? 'Link copied' : copied === 'failed' ? 'Couldn’t copy. Use the address bar.' : 'Copy link'}
              </span>
            </button>
          </li>
          {targets.map((t) => (
            <li key={t.label}>
              <a
                href={t.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-base font-medium text-ink hover:bg-sunken"
              >
                <ExternalLink className="size-5 text-ink-subtle" aria-hidden="true" />
                Share on {t.label}
              </a>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Latest satellite photo of the site. Hidden when there is no photo.  */
/* ------------------------------------------------------------------ */

function SitePhoto({ projectId }: { projectId: string }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  if (state === 'failed') return null;
  return (
    <figure className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="relative aspect-[4/3] bg-sunken">
        {state === 'loading' && <div className="shimmer absolute inset-0" aria-hidden="true" />}
        {/* eslint-disable-next-line @next/next/no-img-element -- same-origin API image, sized server-side */}
        <img
          src={`/api/projects/${encodeURIComponent(projectId)}/satellite?when=latest`}
          alt="Latest satellite photo of the project site. The marker shows the recorded location."
          decoding="async"
          loading="lazy"
          // The server-rendered image can finish before React attaches onLoad, so check on mount too.
          ref={(img) => {
            if (img?.complete) setState(img.naturalWidth > 0 ? 'loaded' : 'failed');
          }}
          onLoad={() => setState('loaded')}
          onError={() => setState('failed')}
          className={`h-full w-full object-cover transition-opacity duration-200 ${state === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>
      <figcaption className="px-3 py-2 text-xs text-ink-muted">Latest satellite photo · Esri Wayback</figcaption>
    </figure>
  );
}

export default function ProjectView({ id, initialProject }: { id: string; initialProject: ProjectDetailData }) {
  const { data } = useProject(id, initialProject);
  const project = data ?? initialProject;
  // Shares its cache with the Citizen reports tab, so this costs one request.
  const { reports: citizenReports, summary: reportSummary } = useProjectReports(project.id);
  const activeTab = useSyncExternalStore(subscribeHash, readHashTab, () => 'overview' as TabType);

  const selectTab = (tab: TabType) => {
    window.history.replaceState(null, '', `#${tab}`);
    hashListeners.forEach((fn) => fn());
  };

  const contractorName = cleanContractorName(project.contractorRaw || 'Unknown contractor');
  const companies = (project.contractors ?? []).map((pc) => pc.contractor);
  const hasPayment = paymentRecorded(project.amountPaid);
  const paidPct = hasPayment && project.budgetPHP > 0 ? Math.round((project.amountPaid / project.budgetPHP) * 100) : null;
  const flags = getFlags(project);
  const documents = projectDocuments(project.contractDocument);
  const documentsOnDpwh = documents.some((d) => /^https:\/\/www\.dpwh\.gov\.ph\//.test(d.url));
  const loc = project.location;
  const exactPin = loc?.exactPin ?? false;
  const locationUnknown = !loc?.province;
  const provinceName = loc?.province ?? (loc?.region ? 'Province not confirmed' : 'Location not confirmed');
  const regionName = loc?.region ?? '';
  const note = locationNote(loc?.quality);

  const tabs: Array<{ id: TabType; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'community', label: 'Citizen reports', count: reportSummary?.total ?? 0 },
  ];

  return (
    <div className="bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:px-12 lg:py-10">
          <div className="min-w-0 space-y-5">
            <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-ink-muted">
              <Link href="/map" className="inline-flex min-h-10 items-center hover:text-accent">
                Map
              </Link>
              {regionName && (
                <>
                  <ChevronRight className="size-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                  <Link href={areaPath(regionName)} className="inline-flex min-h-10 max-w-[14rem] items-center truncate hover:text-accent">
                    {regionName}
                  </Link>
                </>
              )}
              <ChevronRight className="size-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
              {regionName && loc?.province ? (
                <Link
                  href={areaPath(regionName, loc.province)}
                  className="inline-flex min-h-10 max-w-[14rem] items-center truncate hover:text-accent"
                >
                  {provinceName}
                </Link>
              ) : (
                <span className={`max-w-[14rem] truncate ${locationUnknown ? 'italic' : ''}`}>{provinceName}</span>
              )}
              {loc?.approximate && <Badge>Approximate</Badge>}
            </nav>
            {loc?.quality === 'CROWD' ? (
              <div className="-mt-3">
                <LocateCard projectId={project.id} projectName={project.name} quality="CROWD" crowdFix={project.crowdFix} />
              </div>
            ) : (
              note && <p className="-mt-3 text-sm text-ink-muted">{note}</p>
            )}

            {project.missingSince && (
              <p role="note" className="rounded-lg border border-line bg-sunken px-4 py-3 text-sm leading-relaxed text-ink">
                <span className="font-semibold">No longer listed by DPWH</span> since {formatDate(project.missingSince)}.
                This is the last record DPWH published for it.
              </p>
            )}

            <div className="space-y-2">
              <p className="text-sm text-ink-muted">
                {project.category} · {project.status}
              </p>
              <h1 className="text-balance break-words text-xl font-bold leading-snug tracking-tight sm:text-2xl lg:text-3xl lg:leading-tight">
                {project.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-sm text-ink-muted">
                {companies.length > 0 ? (
                  <span className="inline-flex min-h-10 flex-wrap items-center gap-x-1.5">
                    <Building2 className="size-4 shrink-0 text-accent" aria-hidden="true" />
                    {companies.map((c, i) => (
                      <span key={c.id}>
                        {i > 0 && <span className="text-ink-muted"> and </span>}
                        <Link href={`/contractors/${encodeURIComponent(c.id)}`} className="font-semibold text-accent hover:underline">
                          {c.name}
                        </Link>
                      </span>
                    ))}
                  </span>
                ) : (
                  <Link
                    href={`/contractors?q=${encodeURIComponent(contractorName)}`}
                    className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-accent hover:underline"
                  >
                    <Building2 className="size-4 shrink-0" aria-hidden="true" />
                    {contractorName}
                  </Link>
                )}
                <span>
                  {project.startDate ? formatDate(project.startDate) : 'No start date in the record'}
                  {project.startDate && (
                    <> to {project.completionDate ? formatDate(project.completionDate) : 'no target date in the record'}</>
                  )}
                </span>
                <span>
                  Contract <span className="font-mono text-ink">{project.id}</span>
                </span>
              </div>
            </div>

            {flags.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Warning signs from the records">
                {flags.map((f) => (
                  <li key={f.label}>
                    <Badge tone="neutral" className="text-ink">
                      <span className={`size-2 rounded-full ${f.dot}`} aria-hidden="true" />
                      {f.label}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}

            <StatList
              size="lg"
              stats={[
                { label: 'Contract amount', value: formatCurrency(project.budgetPHP), note: 'From the DPWH record' },
                hasPayment
                  ? {
                      label: 'Paid so far',
                      value: formatCurrency(project.amountPaid),
                      note: paidPct === null ? 'Budget unknown' : `${paidPct}% of the contract`,
                    }
                  : { label: 'Paid so far', value: 'Not published', note: 'Not in DPWH’s public data' },
                { label: 'Work done', value: `${Math.round(project.progress)}%`, note: 'As reported by DPWH' },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              {exactPin && (
                <ButtonLink href={`/map?project=${encodeURIComponent(project.id)}`} variant="primary">
                  <MapPin className="size-4" aria-hidden="true" /> Show on map
                </ButtonLink>
              )}
              {documents.length === 0 && (
                // No file on record: open the project's entry on DPWH's portal instead,
                // where DPWH posts documents when it has them.
                <a
                  href={dpwhRecordUrl(project.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass('secondary')}
                  title="Opens this project on DPWH's Transparency Portal"
                >
                  <ExternalLink className="size-4" aria-hidden="true" /> DPWH record
                </a>
              )}
              <ShareButton title={project.name} />
            </div>

            {documents.length > 0 && (
              <section aria-labelledby="documents-heading" className="space-y-2">
                <h2 id="documents-heading" className="text-sm font-semibold text-ink">
                  Documents
                </h2>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {documents.map((d) => (
                    <li key={d.url}>
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="press flex min-h-11 items-center gap-3 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-sunken"
                      >
                        <FileText className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                        <span className="min-w-0 flex-1">{d.label}</span>
                        {d.fileType && <span className="shrink-0 text-xs font-semibold text-ink-muted">{d.fileType}</span>}
                        <ExternalLink className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
                {documentsOnDpwh && (
                  <p className="text-sm text-ink-muted">
                    These open on DPWH&rsquo;s website, which may ask you to tick a security check first. ZIP and RAR files download.
                  </p>
                )}
              </section>
            )}

            {!exactPin && <LocateCard projectId={project.id} projectName={project.name} quality={loc?.quality ?? 'UNKNOWN'} />}
          </div>

          <aside className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:content-start" aria-label="Warning level and site photo">
            <RiskGauge score={project.riskScore || 0} />
            {exactPin && <SitePhoto projectId={project.id} />}
          </aside>
        </div>
      </header>

      <div className="sticky top-[var(--header-total)] z-30 border-b border-line bg-surface">
        <div
          role="tablist"
          aria-label="Project sections"
          className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 scrollbar-none sm:px-8 lg:px-12"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-controls={`panel-${tab.id}`}
                aria-selected={isActive}
                onClick={() => selectTab(tab.id)}
                className={`relative flex min-h-12 items-center gap-2 whitespace-nowrap px-3 text-sm font-semibold transition-colors duration-150 ${
                  isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className={`tabular rounded-full px-1.5 text-xs ${isActive ? 'bg-accent-50 text-accent' : 'bg-sunken text-ink-muted'}`}>
                    {tab.count}
                  </span>
                )}
                {isActive && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:px-12 lg:py-8">
        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" hidden={activeTab !== 'overview'} className="space-y-6">
          <h2 className="sr-only">Overview</h2>
          <ProjectTimeline
            startDate={project.startDate}
            completionDate={project.completionDate}
            status={project.status}
            progress={project.progress}
            reports={citizenReports.map((r) => ({ id: r.id, createdAt: r.createdAt }))}
          />
          <OverviewTab project={project} citizenProgress={reportSummary?.avgProgress ?? null} />
        </div>
        <div role="tabpanel" id="panel-community" aria-labelledby="tab-community" hidden={activeTab !== 'community'}>
          <h2 className="sr-only">Citizen reports</h2>
          <CommunityTab project={project} />
        </div>
      </div>
      <SiteFooter className="mt-10" />
    </div>
  );
}
