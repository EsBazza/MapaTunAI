/** What DPWH's public records leave out, shared by /data and the home page. */
import type { DataCoverage } from '@/lib/data-status';
import type { DataDict } from '@/i18n/dictionaries/data';

/** "12%", or "Under 1%" / "Over 99%" so a rounded figure never hides the last few. */
export function coverageShare(t: DataDict, part: number, whole: number) {
  if (whole <= 0) return '–';
  const pct = (part / whole) * 100;
  if (part > 0 && pct < 1) return t.under1;
  if (part < whole && pct > 99) return t.over99;
  return `${Math.round(pct)}%`;
}

export function coverageGaps(t: DataDict, c: DataCoverage) {
  return [
    { key: 'payment', ...t.gaps.payment, have: c.withPayment, of: c.projects },
    { key: 'target', ...t.gaps.target, have: c.ongoingWithTargetDate, of: c.ongoing },
    { key: 'bidding', ...t.gaps.bidding, have: c.withBidders, of: c.projects },
    { key: 'location', ...t.gaps.location, have: c.exactPins, of: c.projects },
  ];
}
