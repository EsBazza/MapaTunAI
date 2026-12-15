'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Flag, MessageSquare, PlayCircle } from 'lucide-react';
import { formatDate } from '@/lib/format';
import { EASE_OUT, FadeIn } from '@/components/motion';
import { useDict, useLang } from '@/i18n/client';
import type { Lang } from '@/i18n/config';

interface ProjectTimelineProps {
  startDate: string | null;
  completionDate: string | null;
  status: string;
  progress: number;
  reports: Array<{ id: string; createdAt: string }>;
}

const DAY = 24 * 60 * 60 * 1000;

function toTime(d: string | null): number | null {
  if (!d) return null;
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? null : t;
}


/**
 * One bar that tells the project's story in time: when it started, when it
 * was due, where "today" is, and when citizens reported on it. Time past an
 * unmet deadline is drawn in red.
 */
export default function ProjectTimeline({ startDate, completionDate, status, progress, reports }: ProjectTimelineProps) {
  const reduce = useReducedMotion();
  const t = useDict().project.timeline;
  const lang = useLang();
  /** "2 years, 3 months" / "5 months" / "12 days" */
  const humanSpan = (ms: number) => t.span(Math.round(Math.abs(ms) / DAY));
  const start = toTime(startDate);
  const deadline = toTime(completionDate);
  // Read the clock once per mount (keeps render pure).
  // Today at 00:00 UTC: the same on the server and in the browser, so the markers hydrate cleanly.
  const [now] = useState(() => {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    return d.getTime();
  });
  const done = status === 'Completed' || progress >= 100;

  if (start === null) return null;

  const reportTimes = reports.map((r) => toTime(r.createdAt)).filter((t): t is number => t !== null);
  const min = Math.min(start, ...reportTimes);
  const max = Math.max(now, deadline ?? now, ...reportTimes);
  const span = Math.max(max - min, DAY);
  const pos = (t: number) => ((t - min) / span) * 100;

  const overdue = !done && deadline !== null && deadline < now;
  const notStartedYet = start > now;
  const plannedEnd = deadline ?? now;

  let headline: string;
  if (notStartedYet) headline = t.scheduled(humanSpan(start - now));
  else if (done) headline = t.complete(humanSpan(now - start));
  else if (overdue) headline = t.overdue(humanSpan(now - (deadline as number)));
  else if (deadline) headline = t.left(humanSpan(deadline - now));
  else headline = t.noDeadline(humanSpan(now - start));

  const grow = {
    initial: { transform: reduce ? 'scaleX(1)' : 'scaleX(0)' },
    whileInView: { transform: 'scaleX(1)' },
    viewport: { once: true },
  };

  return (
    <FadeIn as="section" className="rounded-xl border border-line bg-surface p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-ink">{t.title}</h3>
          <p className={`mt-0.5 text-sm font-medium ${overdue ? 'text-signal' : 'text-ink-muted'}`}>{headline}</p>
        </div>
      </div>

      {/* Bar */}
      <div className="relative mb-4 mt-8 h-3 sm:mb-10" role="img" aria-label={headline}>
        <div className="absolute inset-0 rounded-full bg-sunken" />
        {/* Planned period */}
        <motion.div
          className="absolute inset-y-0 origin-left rounded-full bg-navy"
          style={{ left: `${pos(start)}%`, width: `${Math.max(0.5, pos(Math.min(plannedEnd, max)) - pos(start))}%` }}
          {...grow}
          transition={{ duration: reduce ? 0 : 0.5, ease: EASE_OUT }}
        />
        {/* Overdue period */}
        {overdue && deadline !== null && (
          <motion.div
            className="absolute inset-y-0 origin-left rounded-r-full bg-risk-critical"
            style={{ left: `${pos(deadline)}%`, width: `${pos(now) - pos(deadline)}%` }}
            {...grow}
            transition={{ duration: reduce ? 0 : 0.3, ease: EASE_OUT, delay: reduce ? 0 : 0.45 }}
          />
        )}

        {/* Start */}
        <Marker left={pos(start)} label={t.start} date={startDate} lang={lang} icon={<PlayCircle className="h-3.5 w-3.5" />} align="start" below />
        {/* Deadline */}
        {deadline !== null && (
          <Marker
            left={pos(deadline)}
            label={t.deadline}
            date={completionDate}
            lang={lang}
            icon={<Flag className="h-3.5 w-3.5" />}
            tone={overdue ? 'red' : 'navy'}
            // Both start and deadline sit below the bar; lift the deadline above when they would collide.
            below={pos(deadline) - pos(start) >= 30 || Math.abs(pos(now) - pos(deadline)) < 18}
          />
        )}
        {/* Today */}
        <div className="absolute -top-2 bottom-[-8px] w-0.5 bg-amber" style={{ left: `${pos(now)}%` }} aria-hidden="true">
          <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber px-2 py-0.5 text-[11px] font-bold text-ink">
            {t.today}
          </span>
        </div>
        {/* Citizen reports */}
        {reportTimes.map((time, i) => (
          <span
            key={reports[i]?.id ?? i}
            title={t.report(formatDate(new Date(time), lang))}
            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-navy-400"
            style={{ left: `${pos(time)}%` }}
          />
        ))}
      </div>

      {/* Phones: the bar is too narrow for labels on it, so the dates are listed here. */}
      <dl className="grid grid-cols-2 gap-3 text-sm sm:hidden">
        <div>
          <dt className="text-xs text-ink-subtle">{t.start}</dt>
          <dd className="font-semibold text-ink">{formatDate(startDate, lang)}</dd>
        </div>
        {deadline !== null && (
          <div>
            <dt className="text-xs text-ink-subtle">{t.deadline}</dt>
            <dd className={`font-semibold ${overdue ? 'text-signal' : 'text-ink'}`}>{formatDate(completionDate, lang)}</dd>
          </div>
        )}
      </dl>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-medium text-ink-subtle">
        <Legend swatch="bg-navy" text={t.planned} />
        {overdue && <Legend swatch="bg-risk-critical" text={t.past} />}
        <Legend swatch="bg-amber" text={t.today} />
        {reportTimes.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-navy-400" aria-hidden="true" />
            {t.reports(reportTimes.length)}
          </span>
        )}
      </div>
    </FadeIn>
  );
}

function Marker({
  left,
  label,
  date,
  icon,
  tone = 'navy',
  align = 'center',
  below = false,
  lang,
}: {
  lang: Lang;
  left: number;
  label: string;
  date: string | null;
  icon: React.ReactNode;
  tone?: 'navy' | 'red';
  align?: 'start' | 'center';
  below?: boolean;
}) {
  const color = tone === 'red' ? 'text-signal' : 'text-navy';
  // Keep edge labels inside the card.
  const shift = left < 12 || align === 'start' ? 'translate-x-0' : left > 88 ? '-translate-x-full' : '-translate-x-1/2';
  return (
    <div
      className={`absolute max-sm:hidden ${below ? 'top-5' : '-top-7'} ${shift} whitespace-nowrap text-[11px] font-bold ${color}`}
      style={{ left: `${left}%` }}
    >
      <span className="inline-flex items-center gap-1">
        {icon}
        {label}
        <span className="font-medium text-ink-subtle">· {formatDate(date, lang)}</span>
      </span>
    </div>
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
