import { describe, expect, it } from 'vitest';
import { readableCase } from './format';

describe('readableCase', () => {
  it('turns capitals into title case, keeping codes and acronyms', () => {
    expect(readableCase('BANK IMPROVEMENT ALONG STA. MARIA RIVER AND ITS TRIBUTARIES, STA. 09+304 - STA. 09+708 (SAN JOSE PATAG SECTION), BULACAN')).toBe(
      'Bank Improvement along Sta. Maria River and Its Tributaries, Sta. 09+304 - Sta. 09+708 (San Jose Patag Section), Bulacan',
    );
    expect(readableCase('CONSTRUCTION OF MULTI-PURPOSE BUILDING, DPWH NCR DISTRICT II')).toBe('Construction of Multi-Purpose Building, DPWH NCR District II');
    expect(readableCase('NEWBIG FOUR J CONSTRUCTION INC.')).toBe('Newbig Four J Construction Inc.');
  });

  it('leaves mixed-case text alone', () => {
    expect(readableCase('Road widening in Cebu City')).toBe('Road widening in Cebu City');
  });
});
