'use client';

import { AlertTriangle, ClipboardCheck, Star } from 'lucide-react';
import type { SummaryLang } from '@/lib/ai-summary';
import { CHECK_ISSUES, COMMENT_MAX, COMMENT_MIN, ISSUE_LABELS, PROBLEM_ISSUES, type IssueType } from '@/lib/reports/constants';
import type { ReportFlowStrings } from './strings';

export interface ReportDetails {
  kind: 'PROBLEM' | 'CHECK';
  issueTypes: IssueType[];
  rating: number | null;
  progressEstimate: number | null;
  workersSeen: boolean | null;
  comment: string;
}

export function detailsComplete(d: ReportDetails): boolean {
  const len = d.comment.trim().length;
  if (len < COMMENT_MIN || len > COMMENT_MAX) return false;
  if (d.kind === 'PROBLEM') return d.issueTypes.length > 0;
  return d.rating !== null;
}

interface DetailsStepProps {
  t: ReportFlowStrings;
  lang: SummaryLang;
  value: ReportDetails;
  onChange: (next: ReportDetails) => void;
}

const chip = (active: boolean) =>
  `min-h-11 rounded-lg border px-4 text-sm font-medium transition-colors ${
    active ? 'border-accent bg-accent text-white' : 'border-line-strong bg-surface text-ink hover:border-accent'
  }`;

export default function DetailsStep({ t, lang, value, onChange }: DetailsStepProps) {
  const set = (patch: Partial<ReportDetails>) => onChange({ ...value, ...patch });
  const issues: readonly IssueType[] = value.kind === 'PROBLEM' ? PROBLEM_ISSUES : CHECK_ISSUES;
  const len = value.comment.trim().length;

  const switchKind = (kind: ReportDetails['kind']) => {
    if (kind === value.kind) return;
    const allowed: readonly string[] = kind === 'PROBLEM' ? PROBLEM_ISSUES : CHECK_ISSUES;
    set({ kind, issueTypes: value.issueTypes.filter((i) => allowed.includes(i)), rating: kind === 'CHECK' ? value.rating : null });
  };

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="text-lg font-bold text-ink">{t.kindTitle}</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {(
            [
              ['PROBLEM', t.kindProblem, t.kindProblemHint, AlertTriangle],
              ['CHECK', t.kindCheck, t.kindCheckHint, ClipboardCheck],
            ] as const
          ).map(([kind, label, hint, Icon]) => (
            <button
              key={kind}
              type="button"
              aria-pressed={value.kind === kind}
              onClick={() => switchKind(kind)}
              className={`flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-colors ${
                value.kind === kind ? 'border-accent bg-accent-50' : 'border-line-strong bg-surface hover:border-accent-200'
              }`}
            >
              <Icon className={`h-5 w-5 ${kind === 'PROBLEM' ? 'text-signal' : 'text-accent'}`} aria-hidden="true" />
              <span className="text-sm font-bold text-ink">{label}</span>
              <span className="text-xs text-ink-muted">{hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-ink">{value.kind === 'PROBLEM' ? t.issuesProblem : t.issuesCheck}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {issues.map((issue) => {
            const active = value.issueTypes.includes(issue);
            return (
              <button
                key={issue}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  set({ issueTypes: active ? value.issueTypes.filter((i) => i !== issue) : [...value.issueTypes, issue] })
                }
                className={chip(active)}
              >
                {ISSUE_LABELS[issue][lang]}
              </button>
            );
          })}
        </div>
      </fieldset>

      {value.kind === 'CHECK' && (
        <fieldset>
          <legend className="text-sm font-semibold text-ink">{t.rating}</legend>
          <div className="mt-2 flex items-center gap-1" role="radiogroup">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={value.rating === n}
                aria-label={t.ratingStars(n)}
                onClick={() => set({ rating: n })}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-amber-50"
              >
                <Star
                  className={`h-7 w-7 ${value.rating !== null && n <= value.rating ? 'fill-amber text-amber' : 'text-line'}`}
                  aria-hidden="true"
                />
              </button>
            ))}
            {value.rating !== null && <span className="ml-2 text-sm font-semibold text-ink">{t.ratingStars(value.rating)}</span>}
          </div>
        </fieldset>
      )}

      <div className="space-y-2">
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={value.progressEstimate !== null}
            onChange={(e) => set({ progressEstimate: e.target.checked ? 50 : null })}
            className="h-5 w-5 accent-accent"
          />
          {t.progressToggle}
        </label>
        {value.progressEstimate !== null && (
          <div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={value.progressEstimate}
              onChange={(e) => set({ progressEstimate: Number(e.target.value) })}
              aria-label={t.progressLabel(value.progressEstimate)}
              className="w-full accent-accent"
            />
            <p className="tabular text-sm text-ink-muted">{t.progressLabel(value.progressEstimate)}</p>
          </div>
        )}
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-ink">{t.workers}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(
            [
              [true, t.yes],
              [false, t.no],
              [null, t.notSure],
            ] as const
          ).map(([v, label]) => (
            <button key={String(v)} type="button" aria-pressed={value.workersSeen === v} onClick={() => set({ workersSeen: v })} className={chip(value.workersSeen === v)}>
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="rf-comment" className="text-sm font-semibold text-ink">
          {t.comment}
        </label>
        <p id="rf-comment-hint" className="text-xs text-ink-subtle">
          {t.commentHint}
        </p>
        <textarea
          id="rf-comment"
          aria-describedby="rf-comment-hint rf-comment-count"
          rows={4}
          maxLength={COMMENT_MAX}
          value={value.comment}
          onChange={(e) => set({ comment: e.target.value })}
          placeholder={t.commentPlaceholder}
          className="mt-2 w-full rounded-xl border border-line bg-surface p-3 text-base text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        />
        <p id="rf-comment-count" className="tabular flex justify-between text-xs text-ink-subtle">
          <span>{len > 0 && len < COMMENT_MIN ? t.commentTooShort(COMMENT_MIN) : ''}</span>
          <span>{t.commentCount(value.comment.length, COMMENT_MAX)}</span>
        </p>
      </div>
    </div>
  );
}
