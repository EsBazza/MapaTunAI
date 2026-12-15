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
export function getDocumentUrl(doc?: DocumentLinks | null): string | null {
  return directDocumentUrl(doc);
}
