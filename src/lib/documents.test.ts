import { describe, expect, it } from 'vitest';
import { directDocumentUrl, dpwhRecordUrl, projectDocuments } from './documents';

describe('projectDocuments', () => {
  it('lists every document on record, contract first, with its file type', () => {
    const docs = projectDocuments({
      sourcePdfUrl: 'https://transparency.dpwh.gov.ph/?search=24A00002',
      noticeToProceedUrl: 'https://www.dpwh.gov.ph/dpwh/sites/default/files/webform/civil_works/notice_to_proceed/24a00002_ntp.pdf',
      contractAgreementUrl: 'https://www.dpwh.gov.ph/dpwh/sites/default/files/webform/civil_works/contract_of_agreement/24a00002_coa.pdf',
      advertisementUrl: 'https://www.dpwh.gov.ph/dpwh/sites/default/files/webform/civil_works/advertisement/24a00002.zip',
      noticeOfAwardUrl: null,
    });
    expect(docs.map((d) => [d.kind, d.fileType])).toEqual([
      ['contractAgreement', 'PDF'],
      ['noticeToProceed', 'PDF'],
      ['advertisement', 'ZIP'],
    ]);
  });

  it('lists a file once when two fields share it, and nothing for no record', () => {
    const same = 'https://www.dpwh.gov.ph/dpwh/sites/default/files/webform/civil_works/x/23oh0001_contract.pdf';
    expect(projectDocuments({ contractAgreementUrl: same, noticeToProceedUrl: same })).toHaveLength(1);
    expect(projectDocuments({ sourcePdfUrl: 'https://mirror.example/a/contract.pdf' })).toEqual([
      { kind: 'other', label: 'Contract document', url: 'https://mirror.example/a/contract.pdf', fileType: 'PDF' },
    ]);
    expect(projectDocuments(null)).toEqual([]);
  });
});

describe('dpwhRecordUrl', () => {
  it('searches the Transparency Portal for the contract ID', () => {
    expect(dpwhRecordUrl('18Z00004')).toBe('https://transparency.dpwh.gov.ph/?search=18Z00004');
    expect(dpwhRecordUrl('A B&C')).toBe('https://transparency.dpwh.gov.ph/?search=A%20B%26C');
  });
});

describe('directDocumentUrl', () => {
  it('prefers the contract agreement, then the notices', () => {
    expect(
      directDocumentUrl({
        contractAgreementUrl: 'https://dcs.infrawatch.ph/contract_agreement/24CG0010/contract_24cg0010.pdf',
        noticeToProceedUrl: 'https://dcs.infrawatch.ph/notice_to_proceed/24CG0010/24cg0010.pdf',
      })
    ).toMatch(/contract_agreement/);
    expect(directDocumentUrl({ noticeOfAwardUrl: 'https://x.example/noa.pdf' })).toBe('https://x.example/noa.pdf');
  });

  it('ignores the DPWH search pages stored for most projects', () => {
    expect(directDocumentUrl({ sourcePdfUrl: 'https://transparency.dpwh.gov.ph/?search=18Z00004' })).toBeNull();
    expect(directDocumentUrl({ sourcePdfUrl: 'https://www.dpwh.gov.ph/dpwh/business/procurement/civil-works/contract/18Z00004' })).toBeNull();
    expect(directDocumentUrl({ sourcePdfUrl: 'https://www.dpwh.gov.ph/files/contract.pdf' })).toBeNull();
  });

  it('accepts a PDF source link from elsewhere, and nothing that is not a link', () => {
    expect(directDocumentUrl({ sourcePdfUrl: 'https://mirror.example/a/contract.PDF' })).toBe('https://mirror.example/a/contract.PDF');
    expect(directDocumentUrl({ sourcePdfUrl: 'https://mirror.example/a/page.html' })).toBeNull();
    expect(directDocumentUrl({ contractAgreementUrl: 'contract.pdf' })).toBeNull();
    expect(directDocumentUrl(null)).toBeNull();
  });
});
