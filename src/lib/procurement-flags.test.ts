import { describe, expect, it } from 'vitest';
import { biddingSignals, parseBidders, type Bidder } from './procurement-flags';

const b = (name: string, pcabId: string | null, isWinner = false): Bidder => ({ name, pcabId, isWinner });

describe('parseBidders', () => {
  it('reads DPWH bidder lists and drops the licence number from names', () => {
    const json = JSON.stringify([
      { name: 'NEWBIG FOUR J CONSTRUCTION INC. (15104)', pcabId: '15104', participation: 100, isWinner: true },
      { name: 'CAANA CONSTRUCTION CORPORATION (34399)', pcabId: '34399', isWinner: false },
    ]);
    expect(parseBidders(json)).toEqual([
      b('NEWBIG FOUR J CONSTRUCTION INC.', '15104', true),
      b('CAANA CONSTRUCTION CORPORATION', '34399'),
    ]);
  });

  it('treats missing or broken lists as no record', () => {
    expect(parseBidders(null)).toBeNull();
    expect(parseBidders('not json')).toBeNull();
    expect(parseBidders('{}')).toBeNull();
    expect(parseBidders('[]')).toBeNull();
  });
});

describe('biddingSignals', () => {
  it('finds single-bidder contracts', () => {
    const s = biddingSignals([
      { projectId: 'A', bidders: [b('ONE', '1', true)] },
      { projectId: 'B', bidders: [b('ONE', '1', true), b('TWO', '2')] },
    ]);
    expect(s).toEqual({ records: 2, singleBidder: ['A'], repeatedGroups: [] });
  });

  it('finds the same companies bidding together on 3 or more contracts, in any order', () => {
    const group = [b('ONE', '1'), b('TWO', '2'), b('THREE', '3')];
    const s = biddingSignals([
      { projectId: 'A', bidders: group },
      { projectId: 'B', bidders: [...group].reverse() },
      { projectId: 'C', bidders: [group[1], group[2], group[0]] },
      { projectId: 'D', bidders: [b('ONE', '1'), b('TWO', '2')] },
    ]);
    expect(s.repeatedGroups).toEqual([{ bidders: ['ONE', 'TWO', 'THREE'], projectIds: ['A', 'B', 'C'] }]);
  });

  it('needs three contracts, not two', () => {
    const pair = [b('ONE', '1'), b('TWO', '2')];
    expect(biddingSignals([{ projectId: 'A', bidders: pair }, { projectId: 'B', bidders: pair }]).repeatedGroups).toEqual([]);
  });
});
