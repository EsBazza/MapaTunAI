'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CalendarDays, Flag, MessageSquare, PlayCircle } from 'lucide-react';
import { formatDate } from '@/lib/format';
import { EASE_OUT, FadeIn } from '@/components/motion';
import { useDict, useLang } from '@/i18n/client';

interface ProjectTimelineProps {
  startDate: string | null;
  completionDate: string | null;
  status: string;
  progress: number;
  reports: Array<{ id: string; createdAt: string }>;
}

const DAY = 24 * 60 * 60 * 1000;
/** Time used minus work done, in points, from which the record reads as behind. */
const BEHIND_GAP = 25;

function toTime(d: string | null): number | null {
  if (!d) return null;
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? null : t;
}

/** 1 January (UTC) of every year inside the range, thinned so labels never crowd. */
function yearTicks(min: number, max: number): Array<{ year: number; time: number }> {
  const first = new Date(min).getUTCFullYear() + 1;
  const last = new Date(max).getUTCFullYear();
  const count = last - first + 1;
  const step = count > 12 ? 3 : count > 7 ? 2 : 1;
  const ticks: Array<{ year: number; time: number }> = [];
  for (let y = first; y <= last; y += step) ticks.push({ year: y, time: Date.UTC(y, 0, 1) });
  return ticks;
}

/** Label alignment that keeps text near the edges inside the card. */
function edgeShift(left: number): string {
  return left < 8 ? 'translate-x-0' : left > 92 ? '-translate-x-full' : '-translate-x-1/2';
}

type Tone = 'default' | 'red' | 'amber';

interface KeyDate {
  key: string;
  time: number;
  label: string;
  date: string;
  icon: React.ReactNode;
  tone: Tone;
}

/**
 * The project in time: when it started, when it ended (or how long it has been
 * running), where today is and when people reported on it, with the work done
 * so far. Every date is also listed in order below the bar (readable on phones
 * and by screen readers).
 *
 * DPWH's completionDate is the date the work ended: only completed and
 * terminated projects have one, never a date in the future. A future date is
 * still treated as a deadline, should the record ever carry one.
 */
export default function ProjectTimeline({ startDate, completionDate, status, progress, reports }: ProjectTimelineProps) {
  const reduce = useReducedMotion();
  const t = useDict().project.timeline;
  const lang = useLang();
  /** "2 years, 3 months" / "5 months" / "12 days" */
  const humanSpan = (ms: number) => t.span(Math.round(Math.abs(ms) / DAY));
  const start = toTime(startDate);
  const endDate = toTime(completionDate);
  // Today at 00:00 UTC, read once per mount: the same on the server and in the browser.
  const [now] = useState(() => {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    return d.getTime();
  });
  const done = status === 'Completed' || progress >= 100;
  const terminated = status === 'Terminated';

  if (start === null) return null;

  // An end date in the past on a finished or stopped project is when it ended; otherwise it is a deadline.
  const ended = endDate !== null && (done || terminated || endDate <= now) ? endDate : null;
  const deadline = ended === null ? endDate : null;

  const reportTimes = reports.map((r) => toTime(r.createdAt)).filter((x): x is number => x !== null);
  const min = Math.min(start, ...reportTimes);
  const max = Math.max(now, endDate ?? now, ...reportTimes);
  const span = Math.max(max - min, DAY);
  const pos = (x: number) => ((x - min) / span) * 100;

  const overdue = !done && !terminated && deadline !== null && deadline < now;
  const notStartedYet = start > now;
  const running = !notStartedYet && !done && !terminated && ended === null;
  // The bar: start to the end date or deadline; with neither, the time since the start.
  const periodEnd = ended ?? deadline ?? now;
  const openEnded = ended === null && deadline === null;

  let headline: string;
  if (notStartedYet) headline = t.scheduled(humanSpan(start - now));
  else if (terminated && ended !== null) headline = t.terminatedAfter(humanSpan(ended - start));
  else if (done && ended !== null) headline = t.finishedIn(humanSpan(ended - start));
  else if (done) headline = t.complete(humanSpan(now - start));
  else if (overdue) headline = t.overdue(humanSpan(now - (deadline as number)));
  else if (deadline) headline = t.left(humanSpan(deadline - now));
  else headline = t.running(humanSpan(now - start));

  // Time used vs work done: only while the work is running against a real deadline.
  const showPace = running && deadline !== null && deadline > start;
  // Running with no deadline: the work done so far, next to how long it has run (headline).
  const showWork = running && !showPace;
  const timePct = showPace ? Math.round(((now - start) / ((deadline as number) - start)) * 100) : 0;
  const workPct = Math.round(Math.min(100, Math.max(0, progress)));
  const behind = showPace && timePct - workPct >= BEHIND_GAP;

  // Key dates, in order. Reports on the same day are one entry.
  const reportDays = new Map<string, { time: number; n: number }>();
  for (const time of reportTimes) {
    const label = formatDate(new Date(time), lang);
    const day = reportDays.get(label);
    reportDays.set(label, { time: day?.time ?? time, n: (day?.n ?? 0) + 1 });
  }
  const keyDates: KeyDate[] = [
    { key: 'start', time: start, label: t.start, date: formatDate(startDate, lang), icon: <PlayCircle className="size-4" />, tone: 'default' as Tone },
    ...(endDate !== null
      ? [{
          key: 'end',
          time: endDate,
          label: ended !== null ? (terminated ? t.terminated : t.completed) : overdue ? t.deadlinePassed : t.deadline,
          date: formatDate(completionDate, lang),
          icon: <Flag className="size-4" />,
          tone: (overdue || (terminated && ended !== null) ? 'red' : 'default') as Tone,
        }]
      : []),
    ...[...reportDays].map(([date, { time, n }]) => ({
      key: `r-${date}`,
      time,
      label: t.reportsOn(n),
      date,
      icon: <MessageSquare className="size-4" />,
      tone: 'default' as Tone,
    })),
    { key: 'today', time: now, label: t.today, date: formatDate(new Date(now), lang), icon: <CalendarDays className="size-4" />, tone: 'amber' as Tone },
  ].sort((a, b) => a.time - b.time);

  const grow = {
    initial: { transform: reduce ? 'scaleX(1)' : 'scaleX(0)' },
    whileInView: { transform: 'scaleX(1)' },
    viewport: { once: true },
  };
  const ticks = yearTicks(min, max);

  return (
    <FadeIn as="section" className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <h3 className="text-sm font-semibold text-ink">{t.title}</h3>
      <p className={`mt-1 text-base font-semibold ${overdue ? 'text-signal' : 'text-ink'}`}>{headline}</p>

      {showPace && (
        <div className="mt-5 space-y-3">
          <PaceBar label={t.pace.time} pct={timePct} note={t.pace.timeNote(timePct)} color={timePct > 100 ? 'bg-risk-critical' : 'bg-amber'} reduce={!!reduce} />
          <PaceBar label={t.pace.work} pct={workPct} note={t.pace.workNote(workPct)} color="bg-record" reduce={!!reduce} />
          {behind && <p className="text-sm font-medium text-signal">{t.pace.behind}</p>}
        </div>
      )}
      {showWork && (
        <div className="mt-5">
          <PaceBar label={t.pace.work} pct={workPct} note={t.pace.workNote(workPct)} color="bg-record" reduce={!!reduce} />
        </div>
      )}

      {/* Bar. Its story is in the headline and the key dates list, so it is hidden from screen readers. */}
      <div className="relative mt-10 h-3" aria-hidden="true">
        <div className="absolute inset-0 rounded-full bg-sunken" />
        <motion.div
          className={`absolute inset-y-0 origin-left rounded-full ${openEnded ? 'bg-record/45' : terminated ? 'bg-signal/70' : 'bg-record'}`}
          style={{ left: `${pos(start)}%`, width: `${Math.max(0.5, pos(Math.min(periodEnd, max)) - pos(start))}%` }}
          {...grow}
          transition={{ duration: reduce ? 0 : 0.5, ease: EASE_OUT }}
        />
        {overdue && deadline !== null && (
          <motion.div
            className="absolute inset-y-0 origin-left rounded-r-full bg-risk-critical"
            style={{ left: `${pos(deadline)}%`, width: `${pos(now) - pos(deadline)}%` }}
            {...grow}
            transition={{ duration: reduce ? 0 : 0.3, ease: EASE_OUT, delay: reduce ? 0 : 0.45 }}
          />
        )}

        {/* Start and deadline: small markers on the bar (their dates are listed below). */}
        <BarMarker left={pos(start)} icon={<PlayCircle className="size-3.5" />} className="text-heading" />
        {endDate !== null && (
          <BarMarker
            left={pos(endDate)}
            icon={<Flag className="size-3.5" />}
            className={overdue || (terminated && ended !== null) ? 'text-signal' : 'text-heading'}
          />
        )}

        {reportTimes.map((time, i) => (
          <span
            key={reports[i]?.id ?? i}
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-navy-400"
            style={{ left: `${pos(time)}%` }}
          />
        ))}

        {/* Today */}
        <div className="absolute -top-2 bottom-[-8px] w-0.5 bg-amber" style={{ left: `${pos(now)}%` }}>
          <span
            className={`absolute -top-6 whitespace-nowrap rounded-full bg-amber px-2 py-0.5 text-[11px] font-bold text-navy-950 ${edgeShift(pos(now))}`}
          >
            {t.today}
          </span>
        </div>
      </div>

      {/* Year marks */}
      <div className="relative mt-2 h-4 text-[11px] font-medium tabular-nums text-ink-subtle" aria-hidden="true">
        {ticks.map(({ year, time }) => (
          <span key={year} className="absolute top-0 -translate-x-1/2" style={{ left: `${pos(time)}%` }}>
            <span className="absolute -top-2 left-1/2 h-1.5 w-px bg-line-strong" />
            {year}
          </span>
        ))}
      </div>

      <h4 className="sr-only">{t.keyDates}</h4>
      <ol className="mt-4 divide-y divide-line border-y border-line">
        {keyDates.map((d) => (
          <li key={d.key} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span
              className={`inline-flex items-center gap-2 font-semibold ${
                d.tone === 'red' ? 'text-signal' : 'text-ink'
              }`}
            >
              <span className={d.tone === 'red' ? 'text-signal' : d.tone === 'amber' ? 'text-amber-ink' : 'text-ink-subtle'} aria-hidden="true">
                {d.icon}
              </span>
              {d.label}
            </span>
            <span className={`tabular-nums ${d.tone === 'red' ? 'font-semibold text-signal' : 'text-ink-muted'}`}>{d.date}</span>
          </li>
        ))}
      </ol>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-medium text-ink-subtle">
        <Legend
          swatch={openEnded ? 'bg-record/45' : terminated ? 'bg-signal/70' : 'bg-record'}
          text={openEnded ? t.soFar : ended !== null ? t.workPeriod : t.planned}
        />
        {overdue && <Legend swatch="bg-risk-critical" text={t.past} />}
        <Legend swatch="bg-amber" text={t.today} />
        {reportTimes.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-navy-400" aria-hidden="true" />
            {t.reports(reportTimes.length)}
          </span>
        )}
      </div>
    </FadeIn>
  );
}

function PaceBar({ label, pct, note, color, reduce }: { label: string; pct: number; note: string; color: string; reduce: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-ink">{label}</span>
        <span className="text-ink-muted">{note}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sunken">
        <motion.div
          className={`h-full origin-left rounded-full ${color}`}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
          initial={{ transform: reduce ? 'scaleX(1)' : 'scaleX(0)' }}
          whileInView={{ transform: 'scaleX(1)' }}
          viewport={{ once: true }}
          transition={{ duration: reduce ? 0 : 0.5, ease: EASE_OUT }}
        />
      </div>
    </div>
  );
}

function BarMarker({ left, icon, className }: { left: number; icon: React.ReactNode; className: string }) {
  return (
    <span
      className={`absolute top-1/2 grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-surface shadow-[0_0_0_1px_var(--color-line)] ${className}`}
      style={{ left: `${left}%` }}
    >
      {icon}
    </span>
  );
}

function Legend({ swatch, text }: { swatch: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-4 rounded-full ${swatch}`} aria-hidden="true" />
      {text}
    </span>
  );
}
