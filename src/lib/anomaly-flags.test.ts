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
    ...overrides,
  };
}
const flags = (p: ReturnType<typeof project>, reports = 0, opts = {}) => computeAnomalyFlags(p, reports, opts);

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

describe('slow progress', () => {
  const slow = (over = {}, reports = 0, opts = {}) => flags(project({ startDate: daysAgo(560), progress: 10, ...over }), reports, opts).flagStalled;
  it('flags ongoing work under 25% done 18 months after its start', () => {
    expect(slow()).toBe(true);
    expect(slow({ progress: 24.9 })).toBe(true);
  });
  it('waits 18 months', () => {
    expect(slow({ startDate: daysAgo(500) })).toBe(false);
  });
  it('is off once a quarter of the work is done', () => {
    expect(slow({ progress: 25 })).toBe(false);
  });
  it('only applies to ongoing work', () => {
    for (const status of ['Completed', 'Terminated', 'Not Yet Started', 'For Procurement']) expect(slow({ status })).toBe(false);
  });
  it('needs a start date', () => {
    expect(slow({ startDate: null })).toBe(false);
  });
  it('leaves 0% to "hasn’t started", and takes over once a report says work began', () => {
    const zero = flags(project({ startDate: daysAgo(560), progress: 0 }));
    expect(zero.flagNeverStarted).toBe(true);
    expect(zero.flagStalled).toBe(false);
    const reported = flags(project({ startDate: daysAgo(560), progress: 0 }), 1);
    expect(reported.flagNeverStarted).toBe(false);
    expect(reported.flagStalled).toBe(true);
  });
});

describe('record date (asOf)', () => {
  it('counts time up to the record’s date, not today', () => {
    expect(flags(project({ startDate: daysAgo(560), progress: 10 }), 0, { asOf: daysAgo(30) }).flagStalled).toBe(false);
    expect(flags(project({ startDate: daysAgo(100), progress: 0 }), 0, { asOf: daysAgo(20) }).flagNeverStarted).toBe(false);
  });
  it('accepts an ISO string and falls back to today when missing', () => {
    expect(flags(project({ startDate: daysAgo(560), progress: 10 }), 0, { asOf: daysAgo(0).toISOString() }).flagStalled).toBe(true);
    expect(flags(project({ startDate: daysAgo(560), progress: 10 }), 0, { asOf: null }).flagStalled).toBe(true);
  });
});

describe('supportedFlags', () => {
  it('drops a stored flag the current rules reject, like the old "overdue" on cancelled contracts', () => {
    const stored = { ...project({ status: 'Terminated', completionDate: daysAgo(100) }), ...flags(project()), flagOverdue: true };
    expect(supportedFlags(stored).flagOverdue).toBe(false);
  });
  it('keeps a stored "slow progress" that a citizen report produced at 0%', () => {
    const p = project({ progress: 0, startDate: daysAgo(560) });
    const stored = { ...p, ...flags(p, 1) };
    expect(stored.flagStalled).toBe(true);
    expect(supportedFlags(stored).flagStalled).toBe(true);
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
