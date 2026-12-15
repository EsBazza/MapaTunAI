interface DocumentLinks {
  sourcePdfUrl?: string | null;
  contractAgreementUrl?: string | null;
  noticeToProceedUrl?: string | null;
  noticeOfAwardUrl?: string | null;
  advertisementUrl?: string | null;
}

const isHttp = (url: string | null | undefined): url is string => !!url && /^https?:\/\//i.test(url);

/**
 * Link to an actual contract document file (agreement, notice to proceed, notice of award,
 * advertisement, or a PDF), or null. The import fills `sourcePdfUrl` with DPWH Transparency
 * search pages for almost every project; those are not documents and never count.
 * The one rule for the project page, the project API and the document routes.
 */
export function directDocumentUrl(doc?: DocumentLinks | null): string | null {
  if (!doc) return null;
  const named = [doc.contractAgreementUrl, doc.noticeToProceedUrl, doc.noticeOfAwardUrl, doc.advertisementUrl].find(isHttp);
  if (named) return named;
  const src = doc.sourcePdfUrl;
  if (isHttp(src) && /\.pdf(\?|#|$)/i.test(src) && !/dpwh\.gov\.ph/i.test(src)) return src;
  return null;
}

/**
 * The project's own entry on DPWH's Transparency Portal: the public record the
 * figures come from, and where DPWH posts documents when it has them. Not a
 * document itself, so it is offered as "the DPWH record", never as a contract.
 */
export function dpwhRecordUrl(projectId: string): string {
  return `https://transparency.dpwh.gov.ph/?search=${encodeURIComponent(projectId)}`;
}

/**
 * Where the "View contract document" button points: the document itself, or null when
 * there is none on file (the page then says so instead of opening a placeholder).
 */
export type DocumentKind = 'contractAgreement' | 'noticeOfAward' | 'noticeToProceed' | 'advertisement' | 'other';

export interface ProjectDocument {
  kind: DocumentKind;
  label: string;
  url: string;
  /** The file type from the link ("PDF", "ZIP"…), or null when it has none. */
  fileType: string | null;
}

const DOCUMENT_ORDER: Array<[Exclude<DocumentKind, 'other'>, keyof DocumentLinks, string]> = [
  ['contractAgreement', 'contractAgreementUrl', 'Contract agreement'],
  ['noticeOfAward', 'noticeOfAwardUrl', 'Notice of award'],
  ['noticeToProceed', 'noticeToProceedUrl', 'Notice to proceed'],
  ['advertisement', 'advertisementUrl', 'Invitation to bid'],
];

function fileType(url: string): string | null {
  try {
    const ext = new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1];
    return ext ? ext.toUpperCase() : null;
  } catch {
    return null;
  }
}

/**
 * Every document on record for a project, contract agreement first. A source
 * PDF that is not one of the four is listed last as "Contract document".
 */
export function projectDocuments(doc?: DocumentLinks | null): ProjectDocument[] {
  if (!doc) return [];
  const list: ProjectDocument[] = [];
  const seen = new Set<string>();
  for (const [kind, key, label] of DOCUMENT_ORDER) {
    const url = doc[key];
    if (isHttp(url) && !seen.has(url)) {
      seen.add(url);
      list.push({ kind, label, url, fileType: fileType(url) });
    }
  }
  const src = doc.sourcePdfUrl;
  if (isHttp(src) && /\.pdf(\?|#|$)/i.test(src) && !/dpwh\.gov\.ph/i.test(src) && !seen.has(src)) {
    list.push({ kind: 'other', label: 'Contract document', url: src, fileType: 'PDF' });
  }
  return list;
}
