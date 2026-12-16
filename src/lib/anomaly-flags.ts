import type { Project } from '@prisma/client';
import { normalizeStatus } from './status';

export interface AnomalyFlags {
  flagStalled: boolean;
  flagNeverStarted: boolean;
  flagOverdue: boolean;
  flagOverpaid: boolean;
  flagPaymentPending: boolean;
}

const STALLED_DAYS = 180;
/** A project gets this long after its start date before "hasn't started" counts. */
const NOT_STARTED_GRACE_DAYS = 90;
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
}

/**
 * The one set of rules for the warning signs. The ingest scripts, the recompute
 * script and the project page all call this, so a flag means the same thing
 * everywhere. Each flag needs every fact it depends on to be in the record;
 * a missing date or payment never turns a flag on.
 */
export function computeAnomalyFlags(
  project: Pick<Project, 'status' | 'progress' | 'startDate' | 'completionDate' | 'amountPaid' | 'budgetPHP'> & {
    lastActivityAt?: Date | string | null;
  },
  latestUpdate: { createdAt: Date } | null,
  /** Published citizen reports that say work has begun (reportShowsWork in src/lib/reports/public.ts). */
  citizenReportCount: number,
  options: FlagOptions = {}
): AnomalyFlags {
  const now = Date.now();
  const status = normalizeStatus(project.status);
  const start = project.startDate ? new Date(project.startDate).getTime() : NaN;
  const end = project.completionDate ? new Date(project.completionDate).getTime() : NaN;

  // Stalled: ongoing, unfinished, and no recorded activity for 180+ days.
  // With no activity date at all we can't tell, so it stays off. Citizen reports
  // never set the activity date: a "no work happening" report must not clear it.
  const referenceRaw = latestUpdate?.createdAt ?? project.lastActivityAt ?? null;
  const referenceTime = referenceRaw ? new Date(referenceRaw).getTime() : NaN;
  const flagStalled =
    status === 'On-Going' &&
    project.progress < 100 &&
    Number.isFinite(referenceTime) &&
    now - referenceTime >= STALLED_DAYS * DAY_MS;

  // Hasn't started: due to be under way (ongoing or not yet started) for 90+ days,
  // 0% work done, and no citizen report saying work has begun. Completed, cancelled and
  // procurement-stage projects never count: a 0% there is a records gap, not a delay.
  const flagNeverStarted =
    (status === 'On-Going' || status === 'Not Yet Started') &&
    Number.isFinite(start) &&
    now - start >= NOT_STARTED_GRACE_DAYS * DAY_MS &&
    project.progress === 0 &&
    citizenReportCount === 0;

  // Past deadline: the target date has passed and the work is still open.
  // Needs a target date; cancelled contracts are their own signal, not "late".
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
export function withCurrentFlags<
  T extends Pick<Project, 'status' | 'progress' | 'startDate' | 'completionDate' | 'amountPaid' | 'budgetPHP'> & {
    lastActivityAt?: Date | string | null;
  },
>(project: T, publishedReportCount: number): T & AnomalyFlags {
  return { ...project, ...computeAnomalyFlags(project, null, publishedReportCount) };
}

/**
 * For lists, where the published report count isn't loaded: keeps a stored flag
 * only if the current rules also support it. It can drop a stale flag but never
 * adds one, so it is safe before the recompute script has run.
 */
export function supportedFlags<
  T extends AnomalyFlags &
    Pick<Project, 'status' | 'progress' | 'startDate' | 'completionDate' | 'amountPaid' | 'budgetPHP'> & {
      lastActivityAt?: Date | string | null;
    },
>(project: T): T {
  const current = computeAnomalyFlags(project, null, 0);
  return {
    ...project,
    flagStalled: project.flagStalled && current.flagStalled,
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
  if (flags.flagStalled) result.push('Stalled');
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

  // 2. Stalled (20 points)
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

