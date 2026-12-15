'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from '@/i18n/link';
import { Building2, Camera, Check, ChevronRight, ExternalLink, FileText, Link2, MapPin, Share2 } from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { Badge, Button, ButtonLink, Sheet, StatList, buttonClass } from '@/components/ui';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useProject, type ProjectDetailData } from '@/hooks/use-projects';
import { useProjectReports } from '@/hooks/use-reports';
import { formatCurrency, formatDate, cleanContractorName } from '@/lib/format';
import { dpwhRecordUrl, projectDocuments } from '@/lib/documents';
import { paymentRecorded } from '@/lib/anomaly-flags';
import { useDict, useLang } from '@/i18n/client';
import { categoryLabel, statusLabel } from '@/i18n/terms';
import type { Dictionary } from '@/i18n/dictionaries';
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
function getFlags(p: ProjectDetailData, t: Dictionary['terms']['flags']) {
  // Tones match the map: red for money without work, amber for late or not started.
  const flags: Array<{ label: string; dot: string; tone: 'warning' | 'caution' | 'neutral' }> = [];
  if (p.flagOverpaid) flags.push({ label: t.overpaid, dot: 'bg-risk-critical', tone: 'warning' });
  if (p.flagStalled) flags.push({ label: t.stalled, dot: 'bg-risk-high', tone: 'warning' });
  if (p.flagOverdue) flags.push({ label: t.overdue, dot: 'bg-risk-elevated', tone: 'caution' });
  if (p.flagNeverStarted) flags.push({ label: t.neverStarted, dot: 'bg-risk-elevated', tone: 'caution' });
  if (p.flagPaymentPending) flags.push({ label: t.paymentPending, dot: 'bg-navy-300', tone: 'neutral' });
  return flags;
}

/* ------------------------------------------------------------------ */
/* Share: the phone's own share sheet when there is one, else a sheet  */
/* ------------------------------------------------------------------ */

function ShareButton({ title }: { title: string }) {
  const isTouch = useMediaQuery('(pointer: coarse)', false);
  const t = useDict().project.share;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');

  const url = () => window.location.href.split('#')[0];
  const text = t.text(title);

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
        <Share2 className="size-4" aria-hidden="true" /> {t.button}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t.sheetTitle} description={title}>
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
                {copied === 'copied' ? t.copied : copied === 'failed' ? t.copyFailed : t.copy}
              </span>
            </button>
          </li>
          {targets.map((target) => (
            <li key={target.label}>
              <a
                href={target.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-base font-medium text-ink hover:bg-sunken"
              >
                <ExternalLink className="size-5 text-ink-subtle" aria-hidden="true" />
                {t.on(target.label)}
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
  const t = useDict().project;
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  if (state === 'failed') return null;
  return (
    <figure className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="relative aspect-[4/3] bg-sunken">
        {state === 'loading' && <div className="shimmer absolute inset-0" aria-hidden="true" />}
        {/* eslint-disable-next-line @next/next/no-img-element -- same-origin API image, sized server-side */}
        <img
          src={`/api/projects/${encodeURIComponent(projectId)}/satellite?when=latest`}
          alt={t.photoAlt}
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
      <figcaption className="px-3 py-2 text-xs text-ink-muted">{t.photoCaption}</figcaption>
    </figure>
  );
}

export default function ProjectView({ id, initialProject }: { id: string; initialProject: ProjectDetailData }) {
  const { data } = useProject(id, initialProject);
  const project = data ?? initialProject;
  const dict = useDict();
  const t = dict.project;
  const lang = useLang();
  // Shares its cache with the Citizen reports tab, so this costs one request.
  const { reports: citizenReports, summary: reportSummary } = useProjectReports(project.id);
  const activeTab = useSyncExternalStore(subscribeHash, readHashTab, () => 'overview' as TabType);

  const selectTab = (tab: TabType) => {
    window.history.replaceState(null, '', `#${tab}`);
    hashListeners.forEach((fn) => fn());
  };

  // "Report what you see": open the reports tab and start the report there.
  const [reportRequest, setReportRequest] = useState(0);
  const startReport = () => {
    selectTab('community');
    setReportRequest((n) => n + 1);
    requestAnimationFrame(() => document.getElementById('panel-community')?.scrollIntoView({ block: 'start' }));
  };

  const contractorName = cleanContractorName(project.contractorRaw || t.unknownContractor);
  const companies = (project.contractors ?? []).map((pc) => pc.contractor);
  const hasPayment = paymentRecorded(project.amountPaid);
  const paidPct = hasPayment && project.budgetPHP > 0 ? Math.round((project.amountPaid / project.budgetPHP) * 100) : null;
  const flags = getFlags(project, dict.terms.flags);
  const documents = projectDocuments(project.contractDocument);
  const documentsOnDpwh = documents.some((d) => /^https:\/\/www\.dpwh\.gov\.ph\//.test(d.url));
  const loc = project.location;
  const exactPin = loc?.exactPin ?? false;
  const locationUnknown = !loc?.province;
  const provinceName = loc?.province ?? (loc?.region ? t.provinceUnknown : t.locationUnknown);
  const regionName = loc?.region ?? '';
  const note = dict.terms.locationNotes[loc?.quality ?? 'UNKNOWN'] ?? null;

  const tabs: Array<{ id: TabType; label: string; count?: number }> = [
    { id: 'overview', label: t.tabs.overview },
    { id: 'community', label: t.tabs.community, count: reportSummary?.total ?? 0 },
  ];

  return (
    <div className="bg-canvas text-ink">
      <header className="border-b border-navy-100 bg-navy-50">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:px-12 lg:py-10">
          <div className="min-w-0 space-y-5">
            <nav aria-label={dict.common.breadcrumb} className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-ink-muted">
              <Link href="/map" className="inline-flex min-h-10 items-center hover:text-accent">
                {t.crumbMap}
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
              {loc?.approximate && <Badge>{t.approximate}</Badge>}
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
                <span className="font-semibold">{t.missingSince}</span>
                {t.missingRest(formatDate(project.missingSince, lang))}
              </p>
            )}

            <div className="space-y-2">
              <p className="text-sm text-ink-muted">
                {categoryLabel(dict.terms, project.category)} · {statusLabel(dict.terms, project.status)}
              </p>
              <h1 className="text-balance break-words text-xl font-bold leading-snug tracking-tight sm:text-2xl lg:text-3xl lg:leading-tight text-navy">
                {project.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-sm text-ink-muted">
                {companies.length > 0 ? (
                  <span className="inline-flex min-h-10 flex-wrap items-center gap-x-1.5">
                    <Building2 className="size-4 shrink-0 text-accent" aria-hidden="true" />
                    {companies.map((c, i) => (
                      <span key={c.id}>
                        {i > 0 && <span className="text-ink-muted">{t.and}</span>}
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
                  {project.startDate ? formatDate(project.startDate, lang) : t.noStart}
                  {project.startDate && t.to(project.completionDate ? formatDate(project.completionDate, lang) : t.noTarget)}
                </span>
                <span>
                  {t.contract} <span className="font-mono text-ink">{project.id}</span>
                </span>
              </div>
            </div>

            {flags.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label={t.flagsLabel}>
                {flags.map((f) => (
                  <li key={f.label}>
                    <Badge tone={f.tone} className="text-sm">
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
                { label: t.stats.amount, value: formatCurrency(project.budgetPHP), note: t.stats.fromRecord },
                hasPayment
                  ? {
                      label: t.stats.paid,
                      value: formatCurrency(project.amountPaid),
                      note: paidPct === null ? t.stats.budgetUnknown : t.stats.ofContract(paidPct),
                    }
                  : { label: t.stats.paid, value: t.stats.notPublished, note: t.stats.notInData },
                { label: t.stats.workDone, value: `${Math.round(project.progress)}%`, note: t.stats.asReported },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={startReport} data-guide="project-report" className={buttonClass('primary')}>
                <Camera className="size-4" aria-hidden="true" /> {t.reportButton}
              </button>
              {exactPin && (
                <ButtonLink href={`/map?project=${encodeURIComponent(project.id)}`} variant="secondary">
                  <MapPin className="size-4" aria-hidden="true" /> {t.showOnMap}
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
                  title={t.docs.dpwhRecordTitle}
                >
                  <ExternalLink className="size-4" aria-hidden="true" /> {t.docs.dpwhRecord}
                </a>
              )}
              <ShareButton title={project.name} />
            </div>

            {documents.length > 0 && (
              <section aria-labelledby="documents-heading" className="space-y-2">
                <h2 id="documents-heading" className="text-sm font-semibold text-ink">
                  {t.docs.heading}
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
                        <span className="min-w-0 flex-1">{t.docs.labels[d.kind]}</span>
                        {d.fileType && <span className="shrink-0 text-xs font-semibold text-ink-muted">{d.fileType}</span>}
                        <ExternalLink className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        <span className="sr-only">{t.docs.opensNewTab}</span>
                      </a>
                    </li>
                  ))}
                </ul>
                {documentsOnDpwh && (
                  <p className="text-sm text-ink-muted">
                    {t.docs.dpwhNote}
                  </p>
                )}
              </section>
            )}

            {!exactPin && <LocateCard projectId={project.id} projectName={project.name} quality={loc?.quality ?? 'UNKNOWN'} />}
          </div>

          <aside className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:content-start" aria-label={t.asideLabel}>
            <RiskGauge score={project.riskScore || 0} />
            {exactPin && <SitePhoto projectId={project.id} />}
          </aside>
        </div>
      </header>

      <div className="sticky top-[var(--header-total)] z-30 border-b border-line bg-surface">
        <div
          role="tablist"
          aria-label={t.tabs.label}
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
          <h2 className="sr-only">{t.tabs.overview}</h2>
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
          <h2 className="sr-only">{t.tabs.community}</h2>
          <CommunityTab project={project} reportRequest={reportRequest} />
        </div>
      </div>
      <SiteFooter className="mt-10" />
    </div>
  );
}
