/**
 * Bidding signals from the bidder lists in DPWH's contract documents
 * (ContractDocument.biddersJson). Few projects have them yet, so every result
 * says how many records it was read from. Wording stays careful: these are
 * patterns worth a closer look, never findings.
 *
 * Not checked: "awarded at 99% or more of the approved budget". DPWH's records
 * here carry the contract amount but not the approved budget for the contract.
 */

export interface Bidder {
  name: string;
  pcabId: string | null;
  isWinner: boolean;
}

export interface BidRecord {
  projectId: string;
  bidders: Bidder[];
}

/** Reads biddersJson; anything unreadable counts as no record. */
export function parseBidders(json: string | null | undefined): Bidder[] | null {
  if (!json) return null;
  try {
    const raw: unknown = JSON.parse(json);
    if (!Array.isArray(raw)) return null;
    const bidders = raw
      .filter((b): b is Record<string, unknown> => !!b && typeof b === 'object')
      .map((b) => ({
        name: String(b.name ?? '').replace(/\s*\(\d+\)\s*$/, '').trim(),
        pcabId: b.pcabId ? String(b.pcabId) : null,
        isWinner: b.isWinner === true,
      }))
      .filter((b) => b.name);
    return bidders.length ? bidders : null;
  } catch {
    return null;
  }
}

export interface BiddingSignals {
  /** Projects with a bidder list. */
  records: number;
  /** Projects where only one company bid. */
  singleBidder: string[];
  /** The same companies bidding against each other on 3 or more contracts. */
  repeatedGroups: Array<{ bidders: string[]; projectIds: string[] }>;
}

export const REPEATED_GROUP_MIN = 3;

function bidderKey(b: Bidder): string {
  return b.pcabId ? `pcab:${b.pcabId}` : `name:${b.name.toUpperCase()}`;
}

export function biddingSignals(records: BidRecord[]): BiddingSignals {
  const singleBidder: string[] = [];
  const groups = new Map<string, { bidders: string[]; projectIds: string[] }>();
  for (const r of records) {
    if (r.bidders.length === 1) {
      singleBidder.push(r.projectId);
      continue;
    }
    const sorted = [...r.bidders].sort((a, b) => bidderKey(a).localeCompare(bidderKey(b)));
    const key = sorted.map(bidderKey).join('|');
    const g = groups.get(key) ?? { bidders: sorted.map((b) => b.name), projectIds: [] };
    g.projectIds.push(r.projectId);
    groups.set(key, g);
  }
  const repeatedGroups = [...groups.values()]
    .filter((g) => g.projectIds.length >= REPEATED_GROUP_MIN)
    .sort((a, b) => b.projectIds.length - a.projectIds.length);
  return { records: records.length, singleBidder, repeatedGroups };
}
