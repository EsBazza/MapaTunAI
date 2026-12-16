/**
 * Plain-language project summary: shared types, facts builder, data hash,
 * deterministic fallback text (EN / FIL), and cache (de)serialization.
 *
 * Numbers and the warning level are ALWAYS computed in code. The AI only
 * explains them in simple words — it never invents figures or observations.
 */
import { formatCurrency, formatDate } from '@/lib/format';
import { paymentRecorded } from '@/lib/anomaly-flags';

export type SummaryLang = 'en' | 'fil';
export const SUMMARY_LANGS: SummaryLang[] = ['en', 'fil'];

export interface PlainSummary {
  headline: string;
  whatItIs: string;
  whereItStands: string;
  whatToWatch: string[];
  whatYouCanDo: string[];
  lang: SummaryLang;
}

export type WarningLevel = 'low' | 'some' | 'high' | 'very_high';

/** Same thresholds as getRiskScoreTier in anomaly-flags.ts. */
export function getWarningLevel(score: number): WarningLevel {
  if (score >= 81) return 'very_high';
  if (score >= 61) return 'high';
  if (score >= 31) return 'some';
  return 'low';
}

export const WARNING_LABELS: Record<SummaryLang, Record<WarningLevel, string>> = {
  en: { low: 'Low', some: 'Some concerns', high: 'High', very_high: 'Very high' },
  fil: { low: 'Mababa', some: 'May ilang alalahanin', high: 'Mataas', very_high: 'Napakataas' },
};

type FlagKey = 'overpaid' | 'stalled' | 'overdue' | 'neverStarted' | 'paymentPending';

export const FLAG_TEXT: Record<SummaryLang, Record<FlagKey, string>> = {
  en: {
    overpaid: 'Most of the money has been paid, but less than 30% of the work is reported done.',
    stalled: 'It has been under way for over 18 months, but less than a quarter of the work is recorded as done.',
    overdue: 'The target end date has passed, but the project is not marked finished.',
    neverStarted: 'The start date has passed, but no work has been reported yet.',
    paymentPending: 'The work is reported finished, but no payment is recorded yet.',
  },
  fil: {
    overpaid: 'Halos buong pera ay nabayaran na, pero wala pang 30% ng trabaho ang naiulat na tapos.',
    stalled: 'Mahigit 18 buwan na itong ginagawa, pero wala pang sangkapat ng trabaho ang nakatalang tapos.',
    overdue: 'Lumampas na sa target na petsa ng pagtatapos, pero hindi pa nakamarkang tapos ang proyekto.',
    neverStarted: 'Lumipas na ang petsa ng simula, pero wala pang naiulat na trabaho.',
    paymentPending: 'Naiulat na tapos ang trabaho, pero wala pang naitalang bayad.',
  },
};

export interface SummaryFactsInput {
  id: string;
  name: string;
  category: string;
  status: string;
  contractorRaw: string | null;
  budgetPHP: number;
  amountPaid: number;
  progress: number;
  startDate: Date | string | null;
  completionDate: Date | string | null;
  provinceName?: string | null;
  regionName?: string | null;
  flagOverpaid: boolean;
  flagStalled: boolean;
  flagOverdue: boolean;
  flagNeverStarted: boolean;
  flagPaymentPending: boolean;
  riskScore: number;
  /** Published citizen reports, newest first. */
  reports: Array<{
    rating: number | null;
    progressEstimate: number | null;
    workersSeen: boolean | null;
    comment: string;
  }>;
}

export interface SummaryFacts {
  name: string;
  category: string;
  status: string;
  contractor: string;
  location: string;
  budget: string;
  paid: string;
  paidPct: number | null;
  workPct: number;
  gapPct: number | null;
  start: string;
  /** When the work ended (DPWH's completion date, given only once work has ended). Not a deadline. */
  ended: string;
  flags: FlagKey[];
  riskScore: number;
  warningLevel: WarningLevel;
  reviewCount: number;
  avgRating: number | null;
  avgSeenProgress: number | null;
  workersSeen: number;
  noWorkersSeen: number;
  comments: string[];
}

export function buildFacts(p: SummaryFactsInput): SummaryFacts {
  // A 0 in DPWH's data can mean "not published", so only a recorded payment gives a percentage.
  const hasPayment = paymentRecorded(p.amountPaid);
  const paidPct = hasPayment && p.budgetPHP > 0 ? Math.round((p.amountPaid / p.budgetPHP) * 100) : null;
  const workPct = Math.round(p.progress || 0);
  const flags: FlagKey[] = [];
  if (p.flagOverpaid) flags.push('overpaid');
  if (p.flagStalled) flags.push('stalled');
  if (p.flagOverdue) flags.push('overdue');
  if (p.flagNeverStarted) flags.push('neverStarted');
  if (p.flagPaymentPending) flags.push('paymentPending');

  const seen = p.reports
    .map((r) => r.progressEstimate)
    .filter((v): v is number => typeof v === 'number');
  const ratings = p.reports.map((r) => r.rating).filter((v): v is number => typeof v === 'number');
  const avgRating = ratings.length > 0 ? ratings.reduce((s, r) => s + r, 0) / ratings.length : null;

  return {
    name: p.name,
    category: p.category || 'Infrastructure',
    status: p.status || 'Unknown',
    contractor: (p.contractorRaw || 'Unknown').replace(/\s*\([^)]*\)\s*$/, '').trim(),
    location: [p.provinceName, p.regionName].filter(Boolean).join(', ') || 'the Philippines',
    budget: formatCurrency(p.budgetPHP || 0),
    paid: hasPayment ? formatCurrency(p.amountPaid) : "not in DPWH's public data",
    paidPct,
    workPct,
    gapPct: paidPct === null ? null : paidPct - workPct,
    start: p.startDate ? formatDate(p.startDate) : 'unknown',
    ended: p.completionDate ? formatDate(p.completionDate) : 'not in the record',
    flags,
    riskScore: p.riskScore,
    warningLevel: getWarningLevel(p.riskScore),
    reviewCount: p.reports.length,
    avgRating: avgRating === null ? null : Math.round(avgRating * 10) / 10,
    avgSeenProgress: seen.length ? Math.round(seen.reduce((a, b) => a + b, 0) / seen.length) : null,
    workersSeen: p.reports.filter((r) => r.workersSeen === true).length,
    noWorkersSeen: p.reports.filter((r) => r.workersSeen === false).length,
    // Cap length; these are untrusted citizen text.
    comments: p.reports.slice(0, 5).map((r) => r.comment.slice(0, 280)),
  };
}

/** Small, isomorphic, stable string hash (FNV-1a). Changes when the data changes. */
export function hashFacts(f: SummaryFacts): string {
  const key = JSON.stringify([
    f.name, f.status, f.budget, f.paid, f.paidPct, f.workPct, f.ended,
    f.flags, f.riskScore, f.reviewCount, f.avgSeenProgress, PROMPT_VERSION,
  ]);
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

/** Bump when the prompt or summary shape changes, to invalidate caches. */
export const PROMPT_VERSION = 3; // 2: payments of 0 are "not published", not "nothing paid". 3: the completion date is when work ended, not a deadline; slow progress replaces stalled

// ─── Fallback (no AI available) ──────────────────────────────

export function buildFallbackSummary(f: SummaryFacts, lang: SummaryLang): PlainSummary {
  const fil = lang === 'fil';
  const watch = f.flags.map((k) => FLAG_TEXT[lang][k]);

  if (f.gapPct !== null && f.gapPct >= 25 && !f.flags.includes('overpaid')) {
    watch.push(
      fil
        ? `Mas malaki ang nabayaran (${f.paidPct}%) kaysa sa naiulat na tapos na trabaho (${f.workPct}%).`
        : `More money has been paid (${f.paidPct}%) than work reported done (${f.workPct}%).`
    );
  }
  if (f.avgSeenProgress !== null && f.workPct - f.avgSeenProgress >= 25) {
    watch.push(
      fil
        ? `Ayon sa mga ulat ng mamamayan, mga ${f.avgSeenProgress}% lang ang mukhang tapos — mas mababa kaysa sa ulat ng DPWH.`
        : `Citizen reports say only about ${f.avgSeenProgress}% looks done — lower than the DPWH report.`
    );
  }

  const paidLine =
    f.paidPct === null
      ? fil
        ? `Wala sa pampublikong datos ng DPWH kung magkano na ang nabayaran. ${f.workPct}% ng trabaho ang naiulat na tapos.`
        : `DPWH's public data doesn't show how much has been paid. ${f.workPct}% of the work is reported done.`
      : fil
        ? `${f.paid} (${f.paidPct}%) na ang nabayaran, at ${f.workPct}% ng trabaho ang naiulat na tapos.`
        : `${f.paid} (${f.paidPct}%) has been paid so far, and ${f.workPct}% of the work is reported done.`;

  const headline =
    watch.length === 0
      ? fil ? 'Walang babala sa record ng proyektong ito.' : 'No warning signs in the record for this project.'
      : fil ? `May ${watch.length} bagay na dapat bantayan sa proyektong ito.` : `There ${watch.length === 1 ? 'is 1 thing' : `are ${watch.length} things`} to watch on this project.`;

  return {
    lang,
    headline,
    whatItIs: fil
      ? `Isang proyektong ${f.category.toLowerCase()} sa ${f.location}, na ginagawa ng ${f.contractor}. Ang budget ay ${f.budget}.`
      : `A ${f.category.toLowerCase()} project in ${f.location}, built by ${f.contractor}. The budget is ${f.budget}.`,
    whereItStands: `${paidLine} ${
      fil ? `Status: ${f.status}. Nagsimula: ${f.start}. Natapos ang trabaho: ${f.ended}.` : `Status: ${f.status}. Started: ${f.start}. Work ended: ${f.ended}.`
    }`,
    whatToWatch: watch,
    whatYouCanDo: [
      fil
        ? 'Kung malapit ka, kumuha ng litrato ng site at magsumite ng ulat dito.'
        : 'If you live nearby, take a photo of the site and send a report here.',
      fil
        ? 'Tingnan ang opisyal na kontrata gamit ang "Contract document" na button, kung mayroon.'
        : 'Check the official contract with the "Contract document" button, if there is one.',
      ...(watch.length > 0
        ? [
            fil
              ? 'Maaari mong itanong ito sa inyong barangay, sa DPWH district office, o sa COA.'
              : 'You can ask about this at your barangay, the DPWH district office, or COA.',
          ]
        : []),
    ],
  };
}

// ─── Cache stored in Project.aiSummary ───────────────────────

export interface SummaryCache {
  v: 1;
  entries: Partial<Record<SummaryLang, { hash: string; summary: PlainSummary }>>;
  /** Satellite photo comparison verdicts, keyed by language. */
  satellite?: Partial<Record<SummaryLang, { key: string; verdict: SatelliteVerdict }>>;
}

/** Parse cache; legacy plain-string summaries are ignored (they get regenerated). */
export function parseSummaryCache(raw: string | null | undefined): SummaryCache {
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.v === 1 && typeof parsed.entries === 'object') {
        return {
          v: 1,
          entries: parsed.entries ?? {},
          ...(parsed.satellite && typeof parsed.satellite === 'object' ? { satellite: parsed.satellite } : {}),
        };
      }
    } catch {
      /* legacy plain-text value */
    }
  }
  return { v: 1, entries: {} };
}

// ─── Satellite photo comparison ──────────────────────────────

export type ChangeSeen = 'clear' | 'some' | 'none' | 'cannot_tell';
export type MatchesReport = 'yes' | 'partly' | 'no' | 'unclear';

export interface SatelliteVerdict {
  lang: SummaryLang;
  changeSeen: ChangeSeen;
  matchesReport: MatchesReport;
  /** What looks different between the two photos, in plain words. */
  whatChanged: string;
  /** How that compares with what the records say. */
  explanation: string;
  caveats: string[];
}

const CHANGE_SEEN: ChangeSeen[] = ['clear', 'some', 'none', 'cannot_tell'];
const MATCHES: MatchesReport[] = ['yes', 'partly', 'no', 'unclear'];

/** Work that is often invisible from above, so "no visible change" must not read as "does not match". */
const HARD_TO_SEE = /rehab|repair|restor|mainten|resurfac|overlay|drain|desilt|dredg|retrofit|upgrad|improv|preventive/i;

export function isHardToSeeFromAbove(name: string, category = ''): boolean {
  return HARD_TO_SEE.test(`${name} ${category}`);
}

/** Validate the model's JSON. Anything unexpected degrades to "cannot tell", never to a stronger claim. */
export function coerceVerdict(raw: unknown, lang: SummaryLang, hardToSee = false): SatelliteVerdict | null {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const whatChanged = str(o.whatChanged);
  const explanation = str(o.explanation);
  if (!whatChanged && !explanation) return null;
  const changeSeen = CHANGE_SEEN.includes(o.changeSeen as ChangeSeen) ? (o.changeSeen as ChangeSeen) : 'cannot_tell';
  const matchesReport = MATCHES.includes(o.matchesReport as MatchesReport) ? (o.matchesReport as MatchesReport) : 'unclear';
  return {
    lang,
    changeSeen,
    // "Matches / doesn't match" is meaningless if the model could not see a change,
    // and "no change" on repair-type work is not evidence of a mismatch.
    matchesReport:
      changeSeen === 'cannot_tell' || (hardToSee && changeSeen === 'none' && matchesReport === 'no')
        ? 'unclear'
        : matchesReport,
    whatChanged,
    explanation,
    caveats: Array.isArray(o.caveats)
      ? o.caveats.filter((c): c is string => typeof c === 'string' && !!c.trim()).map((c) => c.trim()).slice(0, 4)
      : [],
  };
}

/** Validate an AI JSON response into a PlainSummary, falling back field-by-field. */
export function coerceSummary(raw: unknown, fallback: PlainSummary): PlainSummary {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, fb: string) => (typeof v === 'string' && v.trim() ? v.trim() : fb);
  const list = (v: unknown, fb: string[]) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()).slice(0, 5) : fb;
  return {
    lang: fallback.lang,
    headline: str(o.headline, fallback.headline),
    whatItIs: str(o.whatItIs, fallback.whatItIs),
    whereItStands: str(o.whereItStands, fallback.whereItStands),
    whatToWatch: list(o.whatToWatch, fallback.whatToWatch),
    whatYouCanDo: list(o.whatYouCanDo, fallback.whatYouCanDo).length
      ? list(o.whatYouCanDo, fallback.whatYouCanDo)
      : fallback.whatYouCanDo,
  };
}
