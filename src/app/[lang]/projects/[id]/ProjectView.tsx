'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from '@/i18n/link';
import { Building2, Camera, Check, ChevronDown, ChevronRight, ExternalLink, FileText, Link2, MapPin, Share2 } from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { Badge, Button, ButtonLink, SegmentedControl, Sheet, buttonClass } from '@/components/ui';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useProject, type ProjectDetailData } from '@/hooks/use-projects';
import { useProjectReports, useSummaryLang } from '@/hooks/use-reports';
import { formatDate, cleanContractorName, readableCase } from '@/lib/format';
import { dpwhRecordUrl, projectDocuments } from '@/lib/documents';
import { useDict, useLang } from '@/i18n/client';
import { categoryLabel, statusLabel } from '@/i18n/terms';
import { areaPath } from '@/lib/areas/slug';
import { streetViewUrl } from '@/lib/street-view';
import LocateCard from '@/components/locate-flow/LocateCard';
import CommunityTab from './components/CommunityTab';
import WarningSigns from './components/WarningSigns';
import { NewsGroups } from '@/components/news/in-news';
import { GUIDE_IDS, GuideButton, useGuide, type GuideStep } from '@/components/guide/guide';
import type { ProjectNews } from '@/lib/news';
import ProjectTimeline from './components/ProjectTimeline';
import MoneyVsWork from './components/MoneyVsWork';
import AskProject from './components/AskProject';
import SatelliteCompare from './components/SatelliteCompare';
import SatelliteYears from './components/SatelliteYears';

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
/* Documents: every file DPWH published, one tap from the top.        */
/* ------------------------------------------------------------------ */

function DocumentsButton({ project }: { project: ProjectDetailData }) {
  const t = useDict().project.docs;
  const [open, setOpen] = useState(false);
  const documents = projectDocuments(project.contractDocument);
  const onDpwh = documents.some((d) => /^https:\/\/www\.dpwh\.gov\.ph\//.test(d.url));

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <FileText className="size-4" aria-hidden="true" /> {t.button}
        {documents.length > 0 && (
          <span className="tabular rounded-full bg-sunken px-1.5 text-xs font-semibold text-ink-muted">
            <span aria-hidden="true">{documents.length}</span>
            <span className="sr-only">, {t.count(documents.length)}</span>
          </span>
        )}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t.heading} description={readableCase(project.name)}>
        <div className="space-y-4">
          {documents.length > 0 ? (
            <>
              <p className="text-sm text-ink-muted">{t.sheetBody}</p>
              <ul className="space-y-2">
                {documents.map((d) => (
                  <li key={d.url}>
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="press flex min-h-14 items-start gap-3 rounded-lg border border-line-strong bg-surface px-3 py-3 transition-colors hover:bg-sunken"
                    >
                      <FileText className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold text-ink">{t.labels[d.kind]}</span>
                        <span className="block text-sm leading-snug text-ink-muted">{t.about[d.kind]}</span>
                      </span>
                      {d.fileType && <span className="mt-0.5 shrink-0 text-xs font-semibold text-ink-muted">{d.fileType}</span>}
                      <ExternalLink className="mt-1 size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                      <span className="sr-only">{t.opensNewTab}</span>
                    </a>
                  </li>
                ))}
              </ul>
              {onDpwh && <p className="text-xs leading-relaxed text-ink-subtle">{t.dpwhNote}</p>}
            </>
          ) : (
            <p className="rounded-lg bg-canvas p-4 text-[15px] leading-relaxed text-ink-muted">{t.none}</p>
          )}
          <a
            href={dpwhRecordUrl(project.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
            title={t.dpwhRecordTitle}
          >
            {t.dpwhRecord} <ExternalLink className="size-3.5" aria-hidden="true" />
            <span className="sr-only">{t.opensNewTab}</span>
          </a>
        </div>
      </Sheet>
    </>
  );
}

/** A titled block of the page. One look for every section, so the page reads as one story. */
function PageSection({
  id,
  title,
  intro,
  children,
  action,
  guide,
}: {
  id: string;
  title: string;
  intro?: string;
  children: ReactNode;
  action?: ReactNode;
  /** The page tour's mark for this section's heading. */
  guide?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-[calc(var(--header-total)+1rem)] space-y-4">
      <div data-guide={guide} className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="font-display text-2xl font-semibold tracking-tight text-ink">
            {title}
          </h2>
          {intro && <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-ink-muted">{intro}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Satellite photos: before/after by default, every year on request. */
function FromAbove({ project }: { project: ProjectDetailData }) {
  const t = useDict().project.page;
  const [lang] = useSummaryLang();
  const [view, setView] = useState<'compare' | 'years'>('compare');
  return (
    <PageSection
      id="from-above"
      guide="project-above"
      title={t.fromAbove}
      intro={t.fromAboveBody}
      action={
        <SegmentedControl
          label={t.viewLabel}
          value={view}
          onChange={setView}
          options={[
            { value: 'compare', label: t.compare },
            { value: 'years', label: t.years },
          ]}
        />
      }
    >
      <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        {view === 'compare' ? (
          <SatelliteCompare projectId={project.id} lat={project.gpsLat} lng={project.gpsLng} startDate={project.startDate} lang={lang} />
        ) : (
          <SatelliteYears projectId={project.id} />
        )}
      </div>
      <p className="text-sm leading-relaxed text-ink-muted">
        <a
          href={streetViewUrl(project.gpsLat, project.gpsLng)}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent underline-offset-2 hover:underline"
        >
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          {t.streetView}
          <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="sr-only"> {t.streetViewOpens}</span>
        </a>
        <span className="block text-xs text-ink-subtle">{t.streetViewNote}</span>
      </p>
    </PageSection>
  );
}

/** Everything else in the record, folded away: the page leads with what people ask first. */
function Details({ project }: { project: ProjectDetailData }) {
  const dict = useDict();
  const t = dict.project;
  const lang = useLang();
  const office = project.implementingOffice;
  const rows: Array<[string, ReactNode]> = [
    [t.page.contractNumber, <span key="id" className="font-mono">{project.id}</span>],
    [
      t.page.dates,
      project.startDate
        ? `${formatDate(project.startDate, lang)}${t.to(project.completionDate ? formatDate(project.completionDate, lang) : t.noTarget)}`
        : t.noStart,
    ],
    ...(office ? ([[t.page.office, office]] as Array<[string, ReactNode]>) : []),
    ...(project.sourceOfFunds ? ([[t.page.funds, project.sourceOfFunds]] as Array<[string, ReactNode]>) : []),
    ...(project.programName ? ([[t.page.program, project.programName]] as Array<[string, ReactNode]>) : []),
    ...(project.infraYear ? ([[t.page.year, project.infraYear]] as Array<[string, ReactNode]>) : []),
  ];

  return (
    <details id="details" className="group scroll-mt-[calc(var(--header-total)+1rem)] rounded-xl border border-line bg-surface">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-display text-xl font-semibold text-ink">{t.page.details}</span>
          <span className="block text-sm text-ink-muted">{t.page.detailsHint}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-5 border-t border-line px-5 py-5">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-ink-muted">{k}</dt>
              <dd className="mt-0.5 break-words text-sm text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </details>
  );
}

/**
 * A project page that reads top to bottom as answers: what is it, how is it
 * going (money, warnings, time), ask anything, see it from above, what people
 * nearby say, and the full record last.
 */
export default function ProjectView({ id, initialProject, news }: { id: string; initialProject: ProjectDetailData; news?: ProjectNews }) {
  const { data } = useProject(id, initialProject);
  const project = data ?? initialProject;
  const dict = useDict();
  const t = dict.project;
  const lang = useLang();
  const [aiLang, chooseAiLang] = useSummaryLang();
  // Shares its cache with the reports section, so this costs one request.
  const { reports: citizenReports, summary: reportSummary } = useProjectReports(project.id);

  // "Report what you see": open the report form in the reports section.
  const [reportRequest, setReportRequest] = useState(0);
  const startReport = () => {
    setReportRequest((n) => n + 1);
    document.getElementById('community')?.scrollIntoView({ block: 'start' });
  };

  const contractorName = cleanContractorName(project.contractorRaw || t.unknownContractor);
  const companies = (project.contractors ?? []).map((pc) => pc.contractor);
  const loc = project.location;
  const exactPin = loc?.exactPin ?? false;
  const locationUnknown = !loc?.province;
  const provinceName = loc?.province ?? (loc?.region ? t.provinceUnknown : t.locationUnknown);
  const regionName = loc?.region ?? '';
  const note = dict.terms.locationNotes[loc?.quality ?? 'UNKNOWN'] ?? null;

  // First visit to any project page: offer a short tour of how to read it (steps left out when not on the page).
  const tour = dict.tour;
  const guideSteps = useMemo<GuideStep[]>(
    () => [
      { ...tour.project[0] },
      { target: '[data-guide="project-money"]', ...tour.project[1] },
      { target: '[data-guide="project-warnings"]', ...tour.project[2] },
      { target: '[data-guide="project-timeline"]', ...tour.project[3] },
      { target: '[data-guide="project-news"]', ...tour.project[4] },
      { target: '[data-guide="project-above"]', ...tour.project[5] },
      { target: '[data-guide="project-ask"]', ...tour.project[6] },
      { target: '[data-guide="project-report"]', ...tour.project[7] },
    ],
    [tour],
  );
  const guide = useGuide(GUIDE_IDS.project, guideSteps);

  return (
    <div className="bg-canvas text-ink">
      <header className="border-b border-navy-100 bg-navy-50">
        <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-8 lg:py-10">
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
              <Link href={areaPath(regionName, loc.province)} className="inline-flex min-h-10 max-w-[14rem] items-center truncate hover:text-accent">
                {provinceName}
              </Link>
            ) : (
              <span className={`max-w-[14rem] truncate ${locationUnknown ? 'italic' : ''}`}>{provinceName}</span>
            )}
            {loc?.approximate && <Badge>{t.approximate}</Badge>}
          </nav>

          {project.missingSince && (
            <p role="note" className="rounded-lg border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink">
              <span className="font-semibold">{t.missingSince}</span>
              {t.missingRest(formatDate(project.missingSince, lang))}
            </p>
          )}

          <div className="space-y-2">
            <p className="text-sm font-medium text-ink-muted">
              {categoryLabel(dict.terms, project.category)} · {statusLabel(dict.terms, project.status)}
            </p>
            <h1 className="text-balance break-words font-display text-2xl font-semibold leading-tight tracking-tight text-heading sm:text-3xl lg:text-4xl">
              {readableCase(project.name)}
            </h1>
            <p className="flex flex-wrap items-center gap-x-1.5 pt-1 text-sm text-ink-muted">
              <Building2 className="size-4 shrink-0 text-accent" aria-hidden="true" />
              {companies.length > 0 ? (
                companies.map((c, i) => (
                  <span key={c.id}>
                    {i > 0 && t.and}
                    <Link href={`/contractors/${encodeURIComponent(c.id)}`} className="inline-flex min-h-10 items-center font-semibold text-accent hover:underline">
                      {readableCase(c.name)}
                    </Link>
                  </span>
                ))
              ) : (
                <Link href={`/contractors?q=${encodeURIComponent(contractorName)}`} className="inline-flex min-h-10 items-center font-semibold text-accent hover:underline">
                  {readableCase(contractorName)}
                </Link>
              )}
            </p>
          </div>

          {loc?.quality === 'CROWD' ? (
            <LocateCard projectId={project.id} projectName={project.name} quality="CROWD" crowdFix={project.crowdFix} />
          ) : (
            note && <p className="text-sm text-ink-muted">{note}</p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button type="button" onClick={startReport} data-guide="project-report" className={buttonClass('primary')}>
              <Camera className="size-4" aria-hidden="true" /> {t.reportButton}
            </button>
            {exactPin && (
              <ButtonLink href={`/map?project=${encodeURIComponent(project.id)}`} variant="secondary">
                <MapPin className="size-4" aria-hidden="true" /> {t.showOnMap}
              </ButtonLink>
            )}
            <DocumentsButton project={project} />
            <ShareButton title={project.name} />
            <GuideButton onClick={guide.start} label={tour.helpShort} />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-12 px-4 py-8 sm:px-8 lg:py-12">
        <PageSection id="glance" title={t.page.glance}>
          <div className="grid gap-4 md:grid-cols-2">
            {/* One-cell grids, so each card still fills the row's height. */}
            <div data-guide="project-money" className="grid">
              <MoneyVsWork
                budgetPHP={project.budgetPHP}
                amountPaid={project.amountPaid}
                progress={project.progress}
                citizenProgress={reportSummary?.avgProgress ?? null}
              />
            </div>
            <div data-guide="project-warnings" className="grid">
              <WarningSigns project={project} />
            </div>
          </div>
          <div data-guide="project-timeline">
            <ProjectTimeline
              startDate={project.startDate}
              completionDate={project.completionDate}
              status={project.status}
              progress={project.progress}
              reports={citizenReports.map((r) => ({ id: r.id, createdAt: r.createdAt }))}
            />
          </div>
        </PageSection>

        {news && news.project.length + news.contractor.length + news.area.length > 0 && (
          <PageSection id="news" guide="project-news" title={dict.common.news.title} intro={dict.common.news.intro}>
            <NewsGroups
              lang={lang}
              t={dict.common.news}
              groups={[
                { label: dict.common.news.aboutProject, items: news.project },
                { label: dict.common.news.aboutContractor, items: news.contractor },
                { label: dict.common.news.aboutArea(loc?.province ?? ''), items: news.area },
              ]}
            />
          </PageSection>
        )}

        <AskProject projectId={project.id} lang={aiLang} onLangChange={chooseAiLang} />

        {exactPin ? (
          <FromAbove project={project} />
        ) : (
          <PageSection id="from-above" title={t.page.noLocation}>
            <LocateCard projectId={project.id} projectName={project.name} quality={loc?.quality ?? 'UNKNOWN'} />
          </PageSection>
        )}

        <section id="community" aria-labelledby="community-title" className="scroll-mt-[calc(var(--header-total)+1rem)]">
          <CommunityTab project={project} reportRequest={reportRequest} />
        </section>

        <Details project={project} />
      </div>
      <SiteFooter className="mt-4" />
      {guide.ui}
    </div>
  );
}
