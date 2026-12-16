import type { Project } from '@prisma/client';
import { normalizeStatus } from './status';

export interface AnomalyFlags {
  flagStalled: boolean;
  flagNeverStarted: boolean;
  flagOverdue: boolean;
  flagOverpaid: boolean;
  flagPaymentPending: boolean;
}

/** A project gets this long after its start date before "hasn't started" counts. */
const NOT_STARTED_GRACE_DAYS = 90;
/**
 * "Slow progress": under way for 18 months with under a quarter of the work done.
 * 99 in 100 finished DPWH projects took less than 18 months in total (the
 * 2026-12-14 import), so a project this far behind is worth a look.
 */
export const SLOW_PROGRESS_DAYS = 548;
export const SLOW_PROGRESS_BELOW = 25;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * DPWH's public data sends 0 both for "nothing paid" and "payment not published",
 * and today every project in it has 0. So a payment only counts as known when it
 * is above zero. Anything that compares money with work must check this first.
 */
export function paymentRecorded(amountPaid: number | null | undefined): boolean {
  return typeof amountPaid === 'number' && amountPaid > 0;
}

export interface FlagOptions {
  /**
   * The source says this project's payments are published, so a 0 really means
   * nothing has been paid. No source says that yet; until one does,
   * "payment not yet released" stays off.
   */
  paymentsPublished?: boolean;
  /**
   * The date the record describes: the last finished import (getRecordDate).
   * Time is counted up to it, not to today, so a frozen record doesn't make a
   * project look slower every day. Defaults to now.
   */
  asOf?: Date | string | null;
}

type FlagFields = Pick<Project, 'status' | 'progress' | 'startDate' | 'completionDate' | 'amountPaid' | 'budgetPHP'>;

/**
 * The one set of rules for the warning signs. The ingest scripts, the recompute
 * script and the project page all call this, so a flag means the same thing
 * everywhere. Each flag needs every fact it depends on to be in the record;
 * a missing date or payment never turns a flag on.
 */
export function computeAnomalyFlags(
  project: FlagFields,
  /** Published citizen reports that say work has begun (reportShowsWork in src/lib/reports/public.ts). */
  citizenReportCount: number,
  options: FlagOptions = {}
): AnomalyFlags {
  const asOf = options.asOf ? new Date(options.asOf).getTime() : NaN;
  const now = Number.isFinite(asOf) ? asOf : Date.now();
  const status = normalizeStatus(project.status);
  const start = project.startDate ? new Date(project.startDate).getTime() : NaN;
  const end = project.completionDate ? new Date(project.completionDate).getTime() : NaN;

  // Hasn't started: due to be under way (ongoing or not yet started) for 90+ days,
  // 0% work done, and no citizen report saying work has begun. Completed, cancelled and
  // procurement-stage projects never count: a 0% there is a records gap, not a delay.
  const flagNeverStarted =
    (status === 'On-Going' || status === 'Not Yet Started') &&
    Number.isFinite(start) &&
    now - start >= NOT_STARTED_GRACE_DAYS * DAY_MS &&
    project.progress === 0 &&
    citizenReportCount === 0;

  // Slow progress (stored as flagStalled): ongoing for 18+ months with under 25%
  // done. A project at 0% already shows "hasn't started"; it shows this instead
  // once a citizen report says work has begun. DPWH doesn't publish when work
  // last moved, so this measures the record's progress against its start date.
  const flagStalled =
    status === 'On-Going' &&
    Number.isFinite(start) &&
    now - start >= SLOW_PROGRESS_DAYS * DAY_MS &&
    project.progress < SLOW_PROGRESS_BELOW &&
    !flagNeverStarted;

  // Past deadline: the target date has passed and the work is still open.
  // Needs a target date; cancelled contracts are their own signal, not "late".
  // DPWH gives a completion date only once work has ended, so today this never
  // fires; it is kept for a source that publishes real target dates.
  const flagOverdue =
    Number.isFinite(end) &&
    end < now &&
    (status === 'On-Going' || status === 'Not Yet Started' || status === 'Suspended');

  // Paid but little work: needs a recorded payment (see paymentRecorded).
  const flagOverpaid =
    paymentRecorded(project.amountPaid) &&
    project.budgetPHP > 0 &&
    project.progress < 30 &&
    project.amountPaid > 0.8 * project.budgetPHP;

  // Payment not yet released (informational): finished work with nothing paid.
  // Only meaningful when the source publishes payments for this project.
  const flagPaymentPending =
    options.paymentsPublished === true && project.progress === 100 && project.amountPaid === 0;

  return {
    flagStalled,
    flagNeverStarted,
    flagOverdue,
    flagOverpaid,
    flagPaymentPending,
  };
}

/**
 * The project with its flags worked out again from its own fields, so a page
 * never shows a flag that the current rules don't support (stored flags can be
 * stale until the recompute script has run).
 */
export function withCurrentFlags<T extends FlagFields>(
  project: T,
  publishedReportCount: number,
  /** The record's date (getRecordDate); see FlagOptions.asOf. */
  asOf?: Date | string | null,
): T & AnomalyFlags {
  return { ...project, ...computeAnomalyFlags(project, publishedReportCount, { asOf }) };
}

/**
 * For lists, where the published report count isn't loaded: keeps a stored flag
 * only if the current rules also support it. It can drop a stale flag but never
 * adds one, so it is safe before the recompute script has run.
 */
export function supportedFlags<T extends AnomalyFlags & FlagFields>(project: T): T {
  // Counted to today: time only adds signs, so a sign stored at the record's date
  // is still supported. Report count 0 for the same reason (reports only clear signs).
  const current = computeAnomalyFlags(project, 0);
  // A report that saw work turns "hasn't started" into "slow progress", so check both.
  const reported = computeAnomalyFlags(project, 1);
  return {
    ...project,
    flagStalled: project.flagStalled && (current.flagStalled || reported.flagStalled),
    flagNeverStarted: project.flagNeverStarted && current.flagNeverStarted,
    flagOverdue: project.flagOverdue && current.flagOverdue,
    flagOverpaid: project.flagOverpaid && current.flagOverpaid,
    flagPaymentPending: project.flagPaymentPending && current.flagPaymentPending,
  };
}

/**
 * Get the list of active anomaly flag names (excluding informational flags).
 */
export function getActiveAnomalyFlags(flags: AnomalyFlags): string[] {
  const result: string[] = [];
  if (flags.flagStalled) result.push('Slow progress');
  if (flags.flagNeverStarted) result.push('Never Started');
  if (flags.flagOverdue) result.push('Overdue');
  if (flags.flagOverpaid) result.push('Overpaid');
  return result;
}

/**
 * Get all active flag names including informational.
 */
export function getAllActiveFlags(flags: AnomalyFlags): string[] {
  const result = getActiveAnomalyFlags(flags);
  if (flags.flagPaymentPending) result.push('Payment Pending');
  return result;
}

export interface RiskScoreTier {
  label: string;
  color: string;
  badgeClass: string;
  borderClass: string;
  bgClass: string;
}

/**
 * Compute a composite risk score (0 to 100) for a project based on
 * financial disbursement anomalies, delay flags, grace-period-checked milestones,
 * and verified negative whistleblower reports.
 */
export function computeRiskScore(
  project: Pick<
    Project,
    | 'budgetPHP'
    | 'amountPaid'
    | 'progress'
    | 'flagStalled'
    | 'flagOverdue'
    | 'flagNeverStarted'
    | 'flagOverpaid'
  > & {
    /** Pass only PUBLISHED, verified reports (see RISK_REPORT_QUERY). */
    citizenReports?: Array<{ kind: 'PROBLEM' | 'CHECK'; rating: number | null; aiSeverity: string | null }>;
  }
): number {
  let score = 0;

  // 1. Payment-to-progress gap (max 35 points). Only when a payment is recorded.
  if (project.budgetPHP > 0 && paymentRecorded(project.amountPaid)) {
    const disbursementPct = project.amountPaid / project.budgetPHP;
    const progressPct = project.progress / 100;
    const gap = disbursementPct - progressPct;
    if (gap > 0) {
      score += Math.min(35, Math.round(gap * 50));
    }
  }

  // 2. Slow progress (20 points)
  if (project.flagStalled) {
    score += 20;
  }

  // 3. Overdue (15 points)
  if (project.flagOverdue) {
    score += 15;
  }

  // 4. Hasn't started (15 points; the flag already includes a 90-day grace period)
  if (project.flagNeverStarted) {
    score += 15;
  }

  // 5. Overpaid (10 points)
  if (project.flagOverpaid) {
    score += 10;
  }

  // 6. Verified negative citizen reports (up to 5 points): problem reports
  // triaged high/critical, or checks rated <= 2.
  const negativeReports = (project.citizenReports ?? []).filter(
    (r) =>
      (r.kind === 'PROBLEM' && (r.aiSeverity === 'high' || r.aiSeverity === 'critical')) ||
      (r.rating != null && r.rating <= 2)
  ).length;
  score += Math.min(5, negativeReports * 2);

  return Math.min(100, Math.max(0, score));
}

/**
 * Get visual tier styling and label for a given risk score (0-100).
 */
export function getRiskScoreTier(score: number): RiskScoreTier {
  if (score >= 81) {
    return {
      label: 'Critical Risk',
      color: '#ef4444',
      badgeClass: 'text-rose-400 bg-rose-950/60 border-rose-800',
      borderClass: 'border-rose-700',
      bgClass: 'bg-rose-950/20',
    };
  }
  if (score >= 61) {
    return {
      label: 'High Risk',
      color: '#f97316',
      badgeClass: 'text-orange-400 bg-orange-950/60 border-orange-800',
      borderClass: 'border-orange-700',
      bgClass: 'bg-orange-950/20',
    };
  }
  if (score >= 31) {
    return {
      label: 'Moderate Risk',
      color: '#eab308',
      badgeClass: 'text-amber-400 bg-amber-950/60 border-amber-800',
      borderClass: 'border-amber-700',
      bgClass: 'bg-amber-950/20',
    };
  }
  return {
    label: 'Low Risk',
    color: '#10b981',
    badgeClass: 'text-emerald-400 bg-emerald-950/60 border-emerald-800',
    borderClass: 'border-emerald-700',
    bgClass: 'bg-emerald-950/20',
  };
}

