'use client';

import { motion, useReducedMotion } from 'motion/react';
import { formatCurrency } from '@/lib/format';
import { paymentRecorded } from '@/lib/anomaly-flags';
import { CountUp, EASE_OUT, FadeIn } from '@/components/motion';
import { useDict } from '@/i18n/client';

interface MoneyVsWorkProps {
  budgetPHP: number;
  amountPaid: number;
  progress: number;
  citizenProgress?: number | null;
}

function Bar({ label, value, detail, color, delay }: { label: string; value: number; detail?: string; color: string; delay: number }) {
  const reduce = useReducedMotion();
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-medium text-ink-muted">{label}</span>
        <span className="font-bold text-ink">
          <CountUp value={value} format="percent" />
          {detail && <span className="ml-2 text-xs font-medium text-ink-subtle">{detail}</span>}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-sunken">
        {/* Width is fixed; the reveal is a transform so it stays on the compositor. */}
        <motion.div
          className={`h-full origin-left rounded-full ${color}`}
          style={{ width: `${pct}%` }}
          initial={{ transform: reduce ? 'scaleX(1)' : 'scaleX(0)' }}
          whileInView={{ transform: 'scaleX(1)' }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: reduce ? 0 : 0.6, ease: EASE_OUT, delay: reduce ? 0 : delay }}
        />
      </div>
    </div>
  );
}

export default function MoneyVsWork({ budgetPHP, amountPaid, progress, citizenProgress }: MoneyVsWorkProps) {
  const t = useDict().project.money;
  const hasPayment = paymentRecorded(amountPaid);
  const paidPct = hasPayment && budgetPHP > 0 ? Math.round((amountPaid / budgetPHP) * 100) : null;
  const workPct = Math.round(progress || 0);
  const gap = paidPct === null ? null : paidPct - workPct;

  let verdict: { text: string; tone: string };
  if (!hasPayment) {
    verdict = {
      text: t.noPayments,
      tone: 'border-line text-ink-muted',
    };
  } else if (paidPct === null) {
    verdict = { text: t.noBudget, tone: 'border-line text-ink-muted' };
  } else if (gap !== null && gap >= 25) {
    verdict = {
      text: t.ahead(gap),
      tone: 'border-signal/30 bg-signal-50 text-signal',
    };
  } else if (gap !== null && gap <= -25) {
    verdict = {
      text: t.behind,
      tone: 'border-line text-ink-muted',
    };
  } else {
    verdict = { text: t.even, tone: 'border-line text-ink-muted' };
  }

  return (
    <FadeIn as="section" className="rounded-xl border border-line bg-surface p-6 sm:p-7 space-y-5">
      <div>
        <h3 className="text-lg font-bold text-record-ink">{t.title}</h3>
        <p className="mt-0.5 text-sm font-medium text-ink-muted tabular">
          {paidPct === null ? t.workOnly(workPct) : t.both(paidPct, workPct)}
        </p>
      </div>
      <div className="space-y-4">
        {hasPayment && (
          <Bar
            label={t.paidBar}
            value={paidPct ?? 0}
            detail={t.of(formatCurrency(amountPaid), formatCurrency(budgetPHP))}
            color="bg-amber"
            delay={0}
          />
        )}
        <Bar label={t.workBar} value={workPct} color="bg-navy" delay={0.08} />
        {typeof citizenProgress === 'number' && (
          <Bar label={t.citizenBar} value={citizenProgress} color="bg-navy-300" delay={0.16} />
        )}
      </div>
      <p className={`rounded-xl border p-3.5 text-sm font-medium ${verdict.tone}`}>{verdict.text}</p>
    </FadeIn>
  );
}
