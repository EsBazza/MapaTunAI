import { describe, it, expect } from 'vitest';
import { computeAnomalyFlags, computeRiskScore, paymentRecorded, supportedFlags } from './anomaly-flags';

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const daysAhead = (n: number) => new Date(Date.now() + n * DAY);

/** An ordinary ongoing project with nothing wrong. Tests change one fact at a time. */
function project(overrides: Partial<Parameters<typeof computeAnomalyFlags>[0]> = {}) {
  return {
    status: 'On-Going',
    progress: 40,
    startDate: daysAgo(200),
    completionDate: daysAhead(100) as Date | null,
    amountPaid: 0,
    budgetPHP: 10_000_000,
    lastActivityAt: null as Date | null,
    ...overrides,
  };
}
const flags = (p: ReturnType<typeof project>, reports = 0, opts = {}) => computeAnomalyFlags(p, null, reports, opts);

describe('paymentRecorded', () => {
  it('treats 0 and missing as "not published", not "nothing paid"', () => {
    expect(paymentRecorded(0)).toBe(false);
    expect(paymentRecorded(null)).toBe(false);
    expect(paymentRecorded(undefined)).toBe(false);
    expect(paymentRecorded(1)).toBe(true);
  });
});

describe('hasn’t started', () => {
  it('flags ongoing work at 0% more than 90 days after its start', () => {
    expect(flags(project({ progress: 0, startDate: daysAgo(91) })).flagNeverStarted).toBe(true);
    expect(flags(project({ progress: 0, status: 'Not Yet Started', startDate: daysAgo(91) })).flagNeverStarted).toBe(true);
  });
  it('waits 90 days after the start date', () => {
    expect(flags(project({ progress: 0, startDate: daysAgo(30) })).flagNeverStarted).toBe(false);
  });
  it('never flags completed, cancelled or procurement-stage projects (0% there is a records gap)', () => {
    for (const status of ['Completed', 'Terminated', 'For Procurement']) {
      expect(flags(project({ status, progress: 0, startDate: daysAgo(400) })).flagNeverStarted, status).toBe(false);
    }
  });
  it('a citizen report that saw work clears it (callers count only reportShowsWork)', () => {
    expect(flags(project({ progress: 0, startDate: daysAgo(400) }), 1).flagNeverStarted).toBe(false);
  });
  it('any reported progress clears it', () => {
    expect(flags(project({ progress: 1, startDate: daysAgo(400) })).flagNeverStarted).toBe(false);
  });
});

describe('past deadline', () => {
  it('flags open work whose target date has passed', () => {
    expect(flags(project({ completionDate: daysAgo(1) })).flagOverdue).toBe(true);
    expect(flags(project({ status: 'Suspended', completionDate: daysAgo(1) })).flagOverdue).toBe(true);
  });
  it('needs a target date', () => {
    expect(flags(project({ completionDate: null })).flagOverdue).toBe(false);
  });
  it('is never set for cancelled contracts (they are their own signal) or finished work', () => {
    expect(flags(project({ status: 'Terminated', completionDate: daysAgo(100) })).flagOverdue).toBe(false);
    expect(flags(project({ status: 'Completed', completionDate: daysAgo(100) })).flagOverdue).toBe(false);
  });
});

describe('paid but little work done', () => {
  it('flags over 80% paid with under 30% done', () => {
    expect(flags(project({ amountPaid: 9_000_000, progress: 20 })).flagOverpaid).toBe(true);
  });
  it('needs a recorded payment', () => {
    expect(flags(project({ amountPaid: 0, progress: 0 })).flagOverpaid).toBe(false);
  });
  it('is off when the work has caught up', () => {
    expect(flags(project({ amountPaid: 9_000_000, progress: 30 })).flagOverpaid).toBe(false);
  });
});

describe('payment not yet released', () => {
  it('stays off while the source does not publish payments', () => {
    expect(flags(project({ progress: 100, amountPaid: 0 })).flagPaymentPending).toBe(false);
  });
  it('turns on only when payments are published for the project', () => {
    expect(flags(project({ progress: 100, amountPaid: 0 }), 0, { paymentsPublished: true }).flagPaymentPending).toBe(true);
  });
});

describe('no progress for 6+ months', () => {
  it('needs an activity date that is 180+ days old', () => {
    expect(flags(project({ lastActivityAt: daysAgo(181) })).flagStalled).toBe(true);
    expect(flags(project({ lastActivityAt: daysAgo(30) })).flagStalled).toBe(false);
  });
  it('stays off with no activity date at all', () => {
    expect(flags(project({ lastActivityAt: null })).flagStalled).toBe(false);
  });
  it('only applies to ongoing, unfinished work', () => {
    expect(flags(project({ status: 'Completed', lastActivityAt: daysAgo(400) })).flagStalled).toBe(false);
    expect(flags(project({ progress: 100, lastActivityAt: daysAgo(400) })).flagStalled).toBe(false);
  });
});

describe('supportedFlags', () => {
  it('drops a stored flag the current rules reject, like the old "overdue" on cancelled contracts', () => {
    const stored = { ...project({ status: 'Terminated', completionDate: daysAgo(100) }), ...flags(project()), flagOverdue: true };
    expect(supportedFlags(stored).flagOverdue).toBe(false);
  });
  it('never adds a flag that was not stored', () => {
    const p = project({ progress: 0, startDate: daysAgo(400) });
    const stored = { ...p, ...flags(p), flagNeverStarted: false };
    expect(supportedFlags(stored).flagNeverStarted).toBe(false);
  });
});

describe('risk score', () => {
  const base = { budgetPHP: 10_000_000, progress: 20, flagStalled: false, flagOverdue: false, flagNeverStarted: false, flagOverpaid: false };
  it('ignores the money gap when no payment is recorded', () => {
    expect(computeRiskScore({ ...base, amountPaid: 0 })).toBe(0);
  });
  it('counts the money gap when a payment is recorded', () => {
    expect(computeRiskScore({ ...base, amountPaid: 9_000_000 })).toBeGreaterThan(0);
  });
});
