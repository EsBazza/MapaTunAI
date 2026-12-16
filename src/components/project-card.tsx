'use client';

import Link from '@/i18n/link';
import { ChevronRight } from 'lucide-react';
import { formatCurrency, cleanContractorName, readableCase } from '@/lib/format';
import type { ContractorItem, ProjectWithRelations } from '@/hooks/use-projects';
import { useDict } from '@/i18n/client';
import type { TermsDict } from '@/i18n/dictionaries/terms';
import type { CommonDict } from '@/i18n/dictionaries/common';
import { statusLabel } from '@/i18n/terms';

/** Plain-language warning signs, the same wording as the project page. */
function projectFlags(p: ProjectWithRelations, t: TermsDict): string[] {
  const flags: string[] = [];
  if (p.flagOverpaid) flags.push(t.flags.overpaid);
  if (p.flagStalled) flags.push(t.flags.stalled);
  if (p.flagOverdue) flags.push(t.flags.overdue);
  if (p.flagNeverStarted) flags.push(t.flags.neverStarted);
  return flags;
}

function placeOf(p: ProjectWithRelations, t: CommonDict['rows']) {
  const loc = p.location;
  if (loc?.province) return `${loc.province}${loc.approximate ? t.approximate : ''}`;
  return loc?.region ?? t.noLocation;
}

/** One project in a results list. The whole row opens the project page. */
export function ProjectRow({ project }: { project: ProjectWithRelations }) {
  const dict = useDict();
  const t = dict.common.rows;
  const flags = projectFlags(project, dict.terms);
  const progress = Math.min(Math.max(project.progress || 0, 0), 100);
  return (
    <li>
      <Link
        href={`/projects/${encodeURIComponent(project.id)}`}
        className="group flex items-start gap-3 px-4 py-4 transition-colors duration-150 hover:bg-canvas focus-visible:bg-canvas sm:px-5"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
            <span className={project.location?.province ? '' : 'italic'}>{placeOf(project, t)}</span>
            <span aria-hidden="true">·</span>
            <span>{statusLabel(dict.terms, project.status)}</span>
          </p>
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink group-hover:text-accent">
            {readableCase(project.name)}
          </h3>
          <p className="truncate text-sm text-ink-muted">{cleanContractorName(project.contractorRaw || t.unknownContractor)}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-sm">
            <span className="tabular font-semibold text-ink">{formatCurrency(project.budgetPHP)}</span>
            <span className="inline-flex items-center gap-2 text-ink-muted">
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                <span className="block h-full rounded-full bg-record" style={{ width: `${progress}%` }} />
              </span>
              <span className="tabular">{t.done(Math.round(progress))}</span>
            </span>
          </div>
          {flags.length > 0 && (
            <ul className="flex flex-wrap gap-1.5 pt-1" aria-label={t.warnings}>
              {flags.map((f) => (
                <li key={f} className="inline-flex items-center gap-1.5 rounded-full bg-signal-50 px-2 py-0.5 text-xs font-medium text-signal">
                  <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>
          )}
        </div>
        <ChevronRight className="mt-6 size-4 shrink-0 text-ink-subtle group-hover:text-accent" aria-hidden="true" />
      </Link>
    </li>
  );
}

/** One contractor in a results list; opens their page. */
export function ContractorRow({ contractor: c }: { contractor: ContractorItem }) {
  const t = useDict().common.rows;
  return (
    <li>
      <Link
        href={`/contractors/${encodeURIComponent(c.id)}`}
        className="group flex items-start gap-3 px-4 py-4 transition-colors duration-150 hover:bg-canvas focus-visible:bg-canvas sm:px-5"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink group-hover:text-accent">{readableCase(c.name)}</h3>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
            <span className="tabular">
              {c.totalContracts.toLocaleString('en-PH')} {t.contracts(c.totalContracts)}
            </span>
            <span className="tabular font-semibold text-ink">{formatCurrency(c.totalValuePHP)}</span>
            <span className="tabular">{t.avgDone(Math.round(c.avgProgress || 0))}</span>
          </p>
          {/* Late counts need target dates DPWH doesn't publish yet; only cancellations are shown. */}
          {(c.terminatedCount > 0 || c.revoked) && (
            <p className="flex flex-wrap gap-1.5 pt-1 text-xs font-medium">
              {c.revoked && <span className="rounded-full bg-signal-50 px-2 py-0.5 text-signal">{t.revoked}</span>}
              {c.terminatedCount > 0 && (
                <span className="rounded-full bg-signal-50 px-2 py-0.5 text-signal">{t.cancelled(c.terminatedCount.toLocaleString('en-PH'))}</span>
              )}
            </p>
          )}
        </div>
        <ChevronRight className="mt-1.5 size-4 shrink-0 text-ink-subtle group-hover:text-accent" aria-hidden="true" />
      </Link>
    </li>
  );
}

export function RowSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul className="divide-y divide-line" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="space-y-2 px-4 py-4 sm:px-5">
          <div className="shimmer h-3 w-1/4 rounded" />
          <div className="shimmer h-4 w-3/4 rounded" />
          <div className="shimmer h-3 w-1/2 rounded" />
        </li>
      ))}
    </ul>
  );
}
