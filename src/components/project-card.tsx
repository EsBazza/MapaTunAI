import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { formatCurrency, cleanContractorName } from '@/lib/format';
import type { ContractorItem, ProjectWithRelations } from '@/hooks/use-projects';

/** Plain-language warning signs, the same wording as the project page. */
export function projectFlags(p: ProjectWithRelations): string[] {
  const flags: string[] = [];
  if (p.flagOverpaid) flags.push('Paid but little work done');
  if (p.flagStalled) flags.push('No progress for 6+ months');
  if (p.flagOverdue) flags.push('Past deadline');
  if (p.flagNeverStarted) flags.push('Hasn’t started');
  return flags;
}

function placeOf(p: ProjectWithRelations) {
  const loc = p.location;
  if (loc?.province) return `${loc.province}${loc.approximate ? ' (approximate)' : ''}`;
  return loc?.region ?? 'Location not confirmed';
}

/** One project in a results list. The whole row opens the project page. */
export function ProjectRow({ project }: { project: ProjectWithRelations }) {
  const flags = projectFlags(project);
  const progress = Math.min(Math.max(project.progress || 0, 0), 100);
  return (
    <li>
      <Link
        href={`/projects/${encodeURIComponent(project.id)}`}
        className="group flex items-start gap-3 px-4 py-4 transition-colors duration-150 hover:bg-canvas focus-visible:bg-canvas sm:px-5"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
            <span className={project.location?.province ? '' : 'italic'}>{placeOf(project)}</span>
            <span aria-hidden="true">·</span>
            <span>{project.status}</span>
          </p>
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink group-hover:text-accent">
            {project.name}
          </h3>
          <p className="truncate text-sm text-ink-muted">{cleanContractorName(project.contractorRaw || 'Unknown contractor')}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-sm">
            <span className="tabular font-semibold text-ink">{formatCurrency(project.budgetPHP)}</span>
            <span className="inline-flex items-center gap-2 text-ink-muted">
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                <span className="block h-full rounded-full bg-navy" style={{ width: `${progress}%` }} />
              </span>
              <span className="tabular">{Math.round(progress)}% done</span>
            </span>
          </div>
          {flags.length > 0 && (
            <ul className="flex flex-wrap gap-1.5 pt-1" aria-label="Warning signs">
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

/** One contractor in a results list; opens their projects on the contractors page. */
export function ContractorRow({ contractor: c }: { contractor: ContractorItem }) {
  return (
    <li>
      <Link
        href={`/contractors?q=${encodeURIComponent(c.name)}`}
        className="group flex items-start gap-3 px-4 py-4 transition-colors duration-150 hover:bg-canvas focus-visible:bg-canvas sm:px-5"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink group-hover:text-accent">{c.name}</h3>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
            <span className="tabular">
              {c.totalContracts.toLocaleString('en-PH')} {c.totalContracts === 1 ? 'contract' : 'contracts'}
            </span>
            <span className="tabular font-semibold text-ink">{formatCurrency(c.totalValuePHP)}</span>
            <span className="tabular">{Math.round(c.avgProgress || 0)}% average work done</span>
          </p>
          {(c.overdueCount > 0 || c.terminatedCount > 0) && (
            <p className="flex flex-wrap gap-1.5 pt-1 text-xs font-medium">
              {c.overdueCount > 0 && (
                <span className="rounded-full bg-signal-50 px-2 py-0.5 text-signal">{c.overdueCount.toLocaleString('en-PH')} past deadline</span>
              )}
              {c.terminatedCount > 0 && (
                <span className="rounded-full bg-sunken px-2 py-0.5 text-ink-muted">{c.terminatedCount.toLocaleString('en-PH')} cancelled</span>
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
