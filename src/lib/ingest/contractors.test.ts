import { describe, it, expect } from 'vitest';
import { contractorKey, parseContractorMembers } from './contractors';

const one = (raw: string) => {
  const m = parseContractorMembers(raw);
  expect(m).toHaveLength(1);
  return m[0];
};

describe('parseContractorMembers', () => {
  it('reads a single company with its licence number', () => {
    expect(one('GJD CONSTRUCTION & SUPPLY (25866)')).toEqual({
      name: 'GJD CONSTRUCTION & SUPPLY',
      normName: 'GJD CONSTRUCTION & SUPPLY',
      pcabId: '25866',
      revoked: false,
      formerly: null,
    });
  });

  it('splits joint ventures and keeps the revoked marker per member', () => {
    const m = parseContractorMembers('ST. TIMOTHY CONSTRUCTION CORPORATION ([REVOKED] 39196) / STX ENTERPRISES (21547)');
    expect(m.map((x) => [x.name, x.pcabId, x.revoked])).toEqual([
      ['ST. TIMOTHY CONSTRUCTION CORPORATION', '39196', true],
      ['STX ENTERPRISES', '21547', false],
    ]);
  });

  it('separates the former name', () => {
    const m = one('SUNWEST, INC. (FORMERLY: SUNWEST CONSTRUCTION & DEVELOPMENT CORPORATION) (15906)');
    expect(m.name).toBe('SUNWEST, INC.');
    expect(m.formerly).toBe('SUNWEST CONSTRUCTION & DEVELOPMENT CORPORATION');
    expect(m.pcabId).toBe('15906');
  });

  it('copes with former names DPWH cut off', () => {
    expect(one('RUDHIL CONSTRUCTION & ENTERPRISES, INC.(FORMERLY R (22901)')).toMatchObject({
      name: 'RUDHIL CONSTRUCTION & ENTERPRISES, INC.',
      formerly: 'R',
      pcabId: '22901',
    });
    expect(one('TOKWING CONSTRUCTION, CORP.(FOR;  TOKWING CONSTRUC (9650)')).toMatchObject({
      name: 'TOKWING CONSTRUCTION, CORP.',
      formerly: 'TOKWING CONSTRUC',
    });
  });

  it('drops notes DPWH cut off to a few letters or a bare bracket', () => {
    expect(one('COFEJOK CONSTRUCTION AND SUPPLY CORPORATION (FORME (27493)')).toMatchObject({
      name: 'COFEJOK CONSTRUCTION AND SUPPLY CORPORATION',
      pcabId: '27493',
    });
    expect(one('HG-III CONSTRUCTION AND DEVELOPMENT CORPORATION (F (8431)').name).toBe('HG-III CONSTRUCTION AND DEVELOPMENT CORPORATION');
    expect(one('HIGH-INNOVATIVE CONSTRUCTION & DEVELOPMENT PHILS.( (13120)').name).toBe('HIGH-INNOVATIVE CONSTRUCTION & DEVELOPMENT PHILS.');
  });

  it('reads "previously", the "formely" typo and a trailing ", FORMERLY (X)"', () => {
    expect(one('DELROL CONSTRUCTION CORPORATION (PREVIOUSLY :DELROL ENTERPRISES) (37858)')).toMatchObject({
      name: 'DELROL CONSTRUCTION CORPORATION',
      formerly: 'DELROL ENTERPRISES',
    });
    expect(one('JANN-NORRIS CONSTRUCTION AND SUPPLIES INC. (FORMELY: JANN-NORRIS CONSTRUCTION AND SUPPLIES) (35880)').formerly).toBe(
      'JANN-NORRIS CONSTRUCTION AND SUPPLIES',
    );
    expect(one('KING SKY BUILDERS AND SUPPLY INC., FORMERLY (KING EIGHT  BUILDERS AND SUPPLY INC.) (53938)')).toMatchObject({
      name: 'KING SKY BUILDERS AND SUPPLY INC.',
      formerly: 'KING EIGHT BUILDERS AND SUPPLY INC.',
    });
  });

  it('reads abbreviated notes and notes that contain brackets', () => {
    expect(one('E.A. SANCHO CONST. INC. (FORM. E.A. SANCHO CONST.) (5648)')).toMatchObject({
      name: 'E.A. SANCHO CONST. INC.',
      formerly: 'E.A. SANCHO CONST.',
    });
    expect(one('DJSEVILLA CONSOLIDATED BUILDERS CORPORATION (FORMER:TOP-BEST ENGINEERING WORKS & SUPPLIES) (32997)').name).toBe(
      'DJSEVILLA CONSOLIDATED BUILDERS CORPORATION',
    );
    expect(one('STAND STILL CONSTRUCTION INC. (FORMERLY:STAND STILL CONSTRUCTION (SSCI) INC.) (42353)')).toMatchObject({
      name: 'STAND STILL CONSTRUCTION INC.',
      formerly: 'STAND STILL CONSTRUCTION (SSCI) INC.',
    });
  });

  it('leaves a bracket that is part of the name alone', () => {
    expect(one('FRONT NINE KONSTRUCT (BUILDERS & REALTY DEVELOPMENT) CORPORATION (43725)').name).toBe(
      'FRONT NINE KONSTRUCT (BUILDERS & REALTY DEVELOPMENT) CORPORATION',
    );
  });

  it('keeps acronyms in brackets that are part of the name', () => {
    const m = one('B. VICENCIO BUILDERS (BVB), INC. (FORMERLY:B. VICENCIO CONSTRUCTION) (9687)');
    expect(m.name).toBe('B. VICENCIO BUILDERS (BVB), INC.');
    expect(m.formerly).toBe('B. VICENCIO CONSTRUCTION');
  });

  it('drops leading zeros so the same licence matches', () => {
    expect(one('R.A. FANGLAYAN (RAF) GENERAL CONSTRUCTION INC. (FORMERLY:RAF GENERAL CONSTRUCTION) (06699)').pcabId).toBe('6699');
  });

  it('handles three-way joint ventures and companies without a licence number', () => {
    const m = parseContractorMembers(
      'NAMKWANG ENGINEERING AND CONSTRUCTION CO., LTD. / KUKDONG ENGINEERING AND CONSTRUCTION CO. LTD. / GUMGWANG ENGINEERING AND CONSTRUCTION CO., LTD.',
    );
    expect(m).toHaveLength(3);
    expect(m.every((x) => x.pcabId === null)).toBe(true);
  });

  it('does not mistake a company named "JV …" or "JOINT …" for a separator', () => {
    expect(parseContractorMembers('RJIR ENTERPRISES CORPORATION (34843) / JV ENTERPRISES (41582)').map((x) => x.name)).toEqual([
      'RJIR ENTERPRISES CORPORATION',
      'JV ENTERPRISES',
    ]);
    expect(one('JOINT MACRO NORTH CONSTRUCTION AND TRADING CORP. (47784)').name).toBe('JOINT MACRO NORTH CONSTRUCTION AND TRADING CORP.');
  });

  it('returns nothing for placeholders and empty values', () => {
    expect(parseContractorMembers('Unassigned Contractor')).toEqual([]);
    expect(parseContractorMembers('DPWH Registered Contractor')).toEqual([]);
    expect(parseContractorMembers('')).toEqual([]);
    expect(parseContractorMembers(null)).toEqual([]);
  });

  it('lists a company once even if DPWH repeats it', () => {
    expect(parseContractorMembers('ABC BUILDERS (123) / ABC BUILDERS (123)')).toHaveLength(1);
  });
});

describe('contractorKey', () => {
  it('prefers the licence number, so spelling changes still match', () => {
    const [a] = parseContractorMembers('LEGACY CONSTRUCTION CORPORATION (FORMERLY: LEGACY CONSTRUCTION) (22465)');
    const [b] = parseContractorMembers('LEGACY CONSTRUCTION CORP. (22465)');
    expect(contractorKey(a)).toBe(contractorKey(b));
  });
});
