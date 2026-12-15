// Turns DPWH values and the search's English chip labels into the reader's language.
import type { TermsDict } from './dictionaries/terms';

export const statusLabel = (t: TermsDict, status: string) => t.status[status] ?? status;
export const categoryLabel = (t: TermsDict, category: string) => t.category[category] ?? category;

/** A chip the search read from the query ({ kind, label } from /api/projects). */
export function chipLabel(t: TermsDict, term: { kind: string; label: string }): string {
  const { kind, label } = term;
  if (kind === 'year') return t.year(label.replace(/^Year\s+/, ''));
  if (kind === 'contract') return t.contract(label.replace(/^Contract\s+/, ''));
  if (kind === 'place') {
    // "Cebu (province)", "San Jose (10 towns)": only the words in brackets change.
    return label.replace(/\((\d+\s+)?([a-z ]+)\)$/, (_, n: string | undefined, word: string) => `(${n ?? ''}${t.placeKinds[word] ?? word})`);
  }
  return t.searchChip[label] ?? label;
}

/** A note on what the data can't answer, matched by its subject. */
export function noticeText(t: TermsDict, text: string): string {
  if (/target dates/.test(text)) return t.notices.late;
  if (/last moved/.test(text)) return t.notices.stalled;
  if (/payment amounts/.test(text)) return t.notices.payment;
  return text;
}
