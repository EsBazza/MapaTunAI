'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Ban,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  EyeOff,
  History,
  Loader2,
  LogOut,
  MapPin,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { QueueItem } from '@/lib/admin/queue';
import { ISSUE_LABELS, type IssueType } from '@/lib/reports/constants';
import { formatDate } from '@/lib/format';

type Status = QueueItem['status'];
type Action = 'publish' | 'hide' | 'reject' | 'restore';

interface QueueResponse {
  items: QueueItem[];
  counts: Record<Status, number>;
  pagination: { page: number; totalPages: number; total: number };
}

const TABS: Array<{ status: Status; label: string }> = [
  { status: 'PENDING', label: 'Waiting for review' },
  { status: 'PUBLISHED', label: 'Published' },
  { status: 'HIDDEN', label: 'Hidden' },
  { status: 'REJECTED', label: 'Rejected' },
];

/** Plain explanations for every automatic flag. */
const FLAG_LABELS: Record<string, string> = {
  spam: 'Looks like spam or advertising',
  abuse: 'Abusive or hateful language',
  personal_info: 'May name a private person or include contact details',
  photo_unrelated: 'Photo may not show a construction site',
  photo_reused: 'Same photo file was used in another report',
  photo_location_mismatch: 'Camera location is more than 15 km from the project',
  photo_old: 'Photo was taken more than 6 months ago',
  triage_failed: 'The AI check did not run. Review it by hand.',
};

const SEVERITY_CLASS: Record<string, string> = {
  low: 'bg-sunken text-ink-muted',
  medium: 'bg-amber-50 text-amber-ink',
  high: 'bg-orange-50 text-orange-800',
  critical: 'bg-signal-50 text-signal',
};

const ACTIONS_FOR: Record<Status, Action[]> = {
  PENDING: ['publish', 'hide', 'reject'],
  PUBLISHED: ['hide'],
  HIDDEN: ['restore'],
  REJECTED: ['restore'],
};

const ACTION_UI: Record<Action, { label: string; icon: typeof CheckCircle2; className: string; needsNote: boolean }> = {
  publish: { label: 'Publish', icon: CheckCircle2, className: 'bg-risk-low text-white hover:brightness-110', needsNote: false },
  restore: { label: 'Restore and publish', icon: RotateCcw, className: 'bg-navy text-white hover:bg-navy-700', needsNote: false },
  hide: { label: 'Hide', icon: EyeOff, className: 'border border-line bg-surface text-ink hover:border-navy', needsNote: true },
  reject: { label: 'Reject', icon: XCircle, className: 'border border-signal/30 bg-signal-50 text-signal hover:border-signal', needsNote: true },
};

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

export default function ModerationConsole({ email, role }: { email: string; role: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>('PENDING');
  const [page, setPage] = useState(1);

  const queue = useQuery({
    queryKey: ['admin-queue', status, page],
    queryFn: async (): Promise<QueueResponse> => {
      const res = await fetch(`/api/admin/reports?status=${status}&page=${page}`, { cache: 'no-store' });
      if (res.status === 401) {
        router.replace('/admin/login');
        throw new Error('Signed out');
      }
      if (!res.ok) throw new Error(`Could not load the queue (${res.status})`);
      return res.json();
    },
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  const signOut = async () => {
    await fetch('/api/admin/login', { method: 'DELETE' }).catch(() => undefined);
    router.replace('/admin/login');
    router.refresh();
  };

  const counts = queue.data?.counts;

  return (
    <main id="main-content" className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Citizen reports</h1>
          <p className="text-sm text-ink-muted">
            Signed in as {email} ({role.toLowerCase()})
          </p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink hover:border-navy"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
        </button>
      </div>

      <div role="tablist" aria-label="Report status" className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => (
          <button
            key={tab.status}
            type="button"
            role="tab"
            aria-selected={status === tab.status}
            onClick={() => {
              setStatus(tab.status);
              setPage(1);
            }}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
              status === tab.status ? 'bg-navy text-white' : 'bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            {tab.label}
            <span className={`tabular rounded-full px-2 text-xs ${status === tab.status ? 'bg-white/20' : 'bg-sunken'}`}>
              {counts?.[tab.status] ?? '–'}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {queue.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading…
          </div>
        ) : queue.isError ? (
          <p className="rounded-xl bg-signal-50 p-4 text-sm text-signal">{(queue.error as Error).message}</p>
        ) : queue.data && queue.data.items.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center text-sm text-ink-muted">
            {status === 'PENDING' ? 'Nothing waiting. Every report has been reviewed.' : 'No reports here.'}
          </p>
        ) : (
          queue.data?.items.map((item) => <ReportReview key={item.id} item={item} />)
        )}
      </div>

      {queue.data && queue.data.pagination.totalPages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-3 text-sm" aria-label="Pages">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="min-h-11 rounded-full border border-line bg-surface px-4 font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          <span className="tabular text-ink-muted">
            Page {page} of {queue.data.pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= queue.data.pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="min-h-11 rounded-full border border-line bg-surface px-4 font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </main>
  );
}

function ReportReview({ item }: { item: QueueItem }) {
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [hideAll, setHideAll] = useState(true);
  const [showLog, setShowLog] = useState(false);

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-queue'] });

  const moderate = useMutation({
    mutationFn: (action: Action) => postJson(`/api/admin/reports/${encodeURIComponent(item.id)}`, { action, note }),
    onSuccess: refresh,
  });
  const block = useMutation({
    mutationFn: (action: 'block' | 'unblock') =>
      postJson(`/api/admin/reporters/${encodeURIComponent(item.reporter!.id)}`, { action, reason: blockReason, hideReports: hideAll }),
    onSuccess: () => {
      setBlockOpen(false);
      refresh();
    },
  });

  const busy = moderate.isPending || block.isPending;
  const error = (moderate.error ?? block.error) as Error | null;
  const flags = [...new Set([...item.aiFlags, ...item.photos.flatMap((p) => (p.reusedIn > 0 ? ['photo_reused'] : []))])];

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface">
      {/* Summary row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-5">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            {item.kind === 'PROBLEM' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-signal-50 px-2.5 py-0.5 text-signal">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Problem
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-0.5 text-navy">
                <ClipboardCheck className="h-3 w-3" aria-hidden="true" /> Project check
              </span>
            )}
            {item.aiSeverity && (
              <span className={`rounded-full px-2.5 py-0.5 ${SEVERITY_CLASS[item.aiSeverity] ?? SEVERITY_CLASS.low}`}>
                AI severity: {item.aiSeverity}
              </span>
            )}
            {item.verification !== 'VERIFIED' && (
              <span className="rounded-full bg-sunken px-2.5 py-0.5 text-ink-muted">{item.verification.toLowerCase().replace('_', ' ')}</span>
            )}
            {item.previousReportId && <span className="rounded-full bg-sunken px-2.5 py-0.5 text-ink-muted">Follow-up</span>}
          </div>
          <Link href={`/projects/${encodeURIComponent(item.project.id)}#community`} target="_blank" className="block font-bold text-navy hover:underline">
            {item.project.name}
          </Link>
          <p className="text-xs text-ink-subtle">
            Contract {item.project.id} · sent {formatDate(item.createdAt)}
            {item.distanceKm !== null && ` · reporter was ${item.distanceKm} km away`}
            {item.witnesses > 0 && ` · ${item.witnesses} confirmed`}
          </p>
        </div>
      </div>

      <div className="grid gap-5 p-5 md:grid-cols-[1fr_18rem]">
        {/* Content */}
        <div className="space-y-4">
          {flags.length > 0 && (
            <ul className="space-y-1.5">
              {flags.map((f) => (
                <li key={f} className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-ink">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-ink" aria-hidden="true" />
                  {FLAG_LABELS[f] ?? f}
                </li>
              ))}
            </ul>
          )}

          {item.issueTypes.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {item.issueTypes.map((i) => (
                <li key={i} className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-ink">
                  {ISSUE_LABELS[i as IssueType]?.en ?? i}
                </li>
              ))}
            </ul>
          )}

          <p className="whitespace-pre-line break-words text-sm leading-relaxed text-ink">{item.comment}</p>

          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-muted">
            {item.rating !== null && (
              <div>
                <dt className="inline">Rating: </dt>
                <dd className="inline font-semibold text-ink">{item.rating}/5</dd>
              </div>
            )}
            {item.progressEstimate !== null && (
              <div>
                <dt className="inline">Looks done: </dt>
                <dd className="inline font-semibold text-ink">{item.progressEstimate}%</dd>
              </div>
            )}
            {item.workersSeen !== null && (
              <div>
                <dt className="inline">Workers seen: </dt>
                <dd className="inline font-semibold text-ink">{item.workersSeen ? 'yes' : 'no'}</dd>
              </div>
            )}
          </dl>

          {item.aiRationale && (
            <p className="rounded-lg bg-sunken px-3 py-2 text-xs leading-relaxed text-ink-muted">
              <span className="font-semibold text-ink">AI note: </span>
              {item.aiRationale}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {item.photos.map((p) => (
              <figure key={p.id} className="space-y-1">
                <a href={`/api/admin/photos/${p.id}?v=original`} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line hover:border-navy">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/admin/photos/${p.id}`} alt={`Photo ${p.position + 1}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                </a>
                <figcaption className="space-y-0.5 text-[11px] leading-snug text-ink-muted">
                  <span className="flex items-center gap-1">
                    <Camera className="h-3 w-3" aria-hidden="true" />
                    {p.exifTakenAt ? formatDate(p.exifTakenAt) : 'No camera date'}
                  </span>
                  <span className={`flex items-center gap-1 ${p.exifDistanceKm !== null && p.exifDistanceKm > 15 ? 'font-semibold text-signal' : ''}`}>
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    {p.exifDistanceKm !== null ? `${p.exifDistanceKm} km from project` : p.hasExifGps ? 'Project location unknown' : 'No camera location'}
                  </span>
                  {p.reusedIn > 0 && <span className="block font-semibold text-signal">Also in {p.reusedIn} other report(s)</span>}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>

        {/* Decision */}
        <aside className="space-y-3">
          <label htmlFor={`note-${item.id}`} className="text-xs font-semibold text-ink">
            Note {ACTIONS_FOR[item.status].some((a) => ACTION_UI[a].needsNote) && '(required to hide or reject)'}
          </label>
          <textarea
            id={`note-${item.id}`}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why? This is kept in the log."
            className="w-full rounded-xl border border-line p-2.5 text-sm focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/20"
          />
          <div className="flex flex-col gap-2">
            {ACTIONS_FOR[item.status].map((action) => {
              const ui = ACTION_UI[action];
              const Icon = ui.icon;
              return (
                <button
                  key={action}
                  type="button"
                  disabled={busy || (ui.needsNote && !note.trim())}
                  onClick={() => moderate.mutate(action)}
                  className={`press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${ui.className}`}
                >
                  {moderate.isPending && moderate.variables === action ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                  {ui.label}
                </button>
              );
            })}
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-signal-50 px-3 py-2 text-xs font-medium text-signal">
              {error.message}
            </p>
          )}

          {item.reporter && (
            <div className="space-y-2 rounded-xl bg-sunken p-3 text-xs text-ink-muted">
              <p>
                <span className="font-semibold text-ink">Reporter</span> since {formatDate(item.reporter.since)}:{' '}
                {item.reporter.counts.PUBLISHED ?? 0} published, {item.reporter.counts.PENDING ?? 0} waiting,{' '}
                {(item.reporter.counts.HIDDEN ?? 0) + (item.reporter.counts.REJECTED ?? 0)} removed
              </p>
              {item.reporter.blocked ? (
                <>
                  <p className="font-semibold text-signal">Blocked: {item.reporter.blockedReason}</p>
                  <button type="button" disabled={busy} onClick={() => block.mutate('unblock')} className="min-h-9 font-semibold text-navy hover:underline">
                    Unblock this number
                  </button>
                </>
              ) : blockOpen ? (
                <div className="space-y-2">
                  <input
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    maxLength={500}
                    placeholder="Reason for blocking"
                    aria-label="Reason for blocking"
                    className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm"
                  />
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={hideAll} onChange={(e) => setHideAll(e.target.checked)} className="h-4 w-4 accent-navy" />
                    Also hide their waiting and published reports
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy || !blockReason.trim()}
                      onClick={() => block.mutate('block')}
                      className="min-h-9 rounded-full bg-signal px-3 font-bold text-white disabled:opacity-40"
                    >
                      Block number
                    </button>
                    <button type="button" onClick={() => setBlockOpen(false)} className="min-h-9 px-2 font-semibold">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setBlockOpen(true)} className="inline-flex min-h-9 items-center gap-1 font-semibold text-signal hover:underline">
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" /> Block this reporter
                </button>
              )}
            </div>
          )}

          {item.log.length > 0 && (
            <div className="text-xs">
              <button type="button" onClick={() => setShowLog((v) => !v)} aria-expanded={showLog} className="inline-flex min-h-9 items-center gap-1 font-semibold text-ink-muted hover:text-ink">
                <History className="h-3.5 w-3.5" aria-hidden="true" /> History ({item.log.length})
              </button>
              {showLog && (
                <ol className="mt-1 space-y-1.5 border-l border-line pl-3 text-ink-muted">
                  {item.log.map((l, i) => (
                    <li key={i}>
                      <span className="font-semibold text-ink">{l.action}</span> by {l.moderator}, {formatDate(l.createdAt)}
                      {l.note && <span className="block italic">“{l.note}”</span>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}
