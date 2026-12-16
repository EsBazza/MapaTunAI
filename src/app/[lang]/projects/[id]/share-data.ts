// Server-only: imported by layout.tsx and opengraph-image.tsx (uses Prisma + fs).
import { cache } from 'react';
import { prisma } from '@/lib/prisma';
import { cleanProjectTitle } from '@/lib/title-cleaner';
import { projectLocation, shortRegion, LOCATION_SELECT } from '@/lib/location';
import { computeRiskScore, paymentRecorded, withCurrentFlags } from '@/lib/anomaly-flags';
import { getRecordDate } from '@/lib/record-date';
import { RISK_REPORT_QUERY, reportShowsWork } from '@/lib/reports/public';
import { getWarningLevel, WARNING_LABELS, type WarningLevel } from '@/lib/ai-summary';

export interface ShareSummary {
  id: string;
  title: string;
  place: string;
  /** The place without the "(approximate)" note, for pages that add it in their own language. */
  placeName: string;
  approximate: boolean;
  budgetPHP: number;
  paidPct: number | null;
  workPct: number;
  riskScore: number;
  warningLevel: WarningLevel;
  warningLabel: string;
}

/**
 * The few public facts used by the page <head> and the share image.
 * Reads the DB only (never the live scraper or Gemini) so link previews stay fast.
 * Returns null when the project is unknown or the DB is unreachable.
 */
export const getShareSummary = cache(async (id: string): Promise<ShareSummary | null> => {
  try {
    const stored = await prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        budgetPHP: true,
        amountPaid: true,
        progress: true,
        status: true,
        startDate: true,
        completionDate: true,
        lastActivityAt: true,
        ...LOCATION_SELECT,
        citizenReports: RISK_REPORT_QUERY,
      },
    });
    if (!stored) return null;
    const p = withCurrentFlags(stored, stored.citizenReports.filter(reportShowsWork).length, await getRecordDate());

    const loc = projectLocation(p);
    const riskScore = computeRiskScore(p);
    const level = getWarningLevel(riskScore);
    return {
      id: p.id,
      title: cleanProjectTitle(p.name),
      placeName: loc.province ? `${loc.province}, ${shortRegion(loc.region)}` : loc.label,
      approximate: Boolean(loc.province && loc.approximate),
      place: loc.province
        ? `${loc.province}, ${shortRegion(loc.region)}${loc.approximate ? ' (approximate)' : ''}`
        : loc.label,
      budgetPHP: p.budgetPHP,
      paidPct: paymentRecorded(p.amountPaid) && p.budgetPHP > 0 ? Math.round((p.amountPaid / p.budgetPHP) * 100) : null,
      workPct: Math.round(p.progress || 0),
      riskScore,
      warningLevel: level,
      warningLabel: WARNING_LABELS.en[level],
    };
  } catch (err) {
    console.warn(`[share] could not load project ${id}:`, err);
    return null;
  }
});
