import { escapeHtml } from '@/lib/html';
import { formatCurrency } from '@/lib/format';
import { riskLabel, PIN_COLORS } from './map-types';
import type { MapDict } from '@/i18n/dictionaries/map';
import type { ClusterMix } from './cluster-markers';
import { categoryInfo } from './pin-icons';

const CARD =
  'background:#fff;border-radius:12px;padding:12px 14px;color:#0b1b33;' +
  'font-family:var(--font-sans),system-ui,sans-serif;min-width:230px;max-width:280px;font-size:13px;' +
  'border:1px solid #e2e6ec;box-shadow:0 1px 2px rgba(11,27,51,0.06),0 8px 24px -6px rgba(11,27,51,0.18);';
const ROW = 'display:flex;justify-content:space-between;gap:12px;margin-top:4px;';
const MUTED = 'color:#5d6b82;';

export interface PinPopupData {
  id: string;
  name?: string;
  category: string;
  budget: number;
  progress: number;
  risk: 0 | 1 | 2;
  done: boolean;
}

/**
 * All dynamic text is escaped: project names come from external data.
 * href: the project page in the page's language ("/fil/projects/…" on Filipino pages).
 */
export function pinPopupHtml(p: PinPopupData, withLink: boolean, t: MapDict, href: string): string {
  const status = riskLabel(p.risk, p.done, t.risk);
  const category = t.category[categoryInfo(p.category).key];
  const title = p.name || t.project(p.id);
  return `
    <div style="${CARD}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span style="font-size:12px;color:#5d6b82;">${escapeHtml(category)}</span>
        <span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:#0b1b33;background:#eef0f4;padding:2px 8px;border-radius:999px;">
          <span style="width:7px;height:7px;border-radius:999px;background:${status.color};"></span>${escapeHtml(status.text)}
        </span>
      </div>
      <div style="font-weight:600;margin-top:7px;line-height:1.35;font-size:14px;color:#0b1b33;">${escapeHtml(title)}</div>
      <div style="margin-top:9px;padding-top:7px;border-top:1px solid #e2e6ec;">
        <div style="${ROW}"><span style="${MUTED}">${escapeHtml(t.budget)}</span><strong style="font-weight:600;">${escapeHtml(formatCurrency(p.budget))}</strong></div>
        <div style="${ROW}"><span style="${MUTED}">${escapeHtml(t.workDone)}</span><strong style="font-weight:600;">${escapeHtml(Math.round(p.progress))}%</strong></div>
      </div>
      ${
        withLink
          ? `<a data-project-link="${escapeHtml(p.id)}" href="${escapeHtml(href)}" style="display:block;margin-top:10px;text-align:center;font-weight:600;color:#fff;background:#1556b5;border-radius:8px;padding:10px 0;text-decoration:none;">${escapeHtml(t.openProject)}</a>`
          : `<div style="margin-top:8px;font-size:12px;font-weight:600;color:#1556b5;text-align:right;">${escapeHtml(t.clickToOpen)}</div>`
      }
    </div>`;
}

export function clusterPopupHtml(mix: ClusterMix, t: MapDict): string {
  const rows = [
    { n: mix.red, color: PIN_COLORS.red, label: t.risk.red },
    { n: mix.amber, color: PIN_COLORS.amber, label: t.risk.amber },
    { n: mix.green, color: PIN_COLORS.green, label: t.risk.green },
    { n: mix.done, color: PIN_COLORS.done, label: t.risk.done },
  ].filter((r) => r.n > 0);
  return `
    <div style="${CARD}min-width:210px;">
      <div style="font-size:14px;font-weight:600;">${escapeHtml(t.clusterHere(mix.total.toLocaleString('en-PH')))}</div>
      ${mix.budget > 0 ? `<div style="${ROW}"><span style="${MUTED}">${escapeHtml(t.totalBudget)}</span><strong style="font-weight:600;">${escapeHtml(formatCurrency(mix.budget))}</strong></div>` : ''}
      <div style="margin-top:8px;padding-top:7px;border-top:1px solid #e2e6ec;">
        ${rows
          .map(
            (r) =>
              `<div style="${ROW}align-items:center;"><span style="display:inline-flex;align-items:center;gap:6px;color:#44526a;"><span style="width:8px;height:8px;border-radius:999px;background:${r.color};"></span>${escapeHtml(r.label)}</span><strong style="font-weight:600;">${escapeHtml(r.n.toLocaleString('en-PH'))}</strong></div>`,
          )
          .join('')}
      </div>
      <div style="margin-top:8px;font-size:12px;color:#5d6b82;">${escapeHtml(t.clickToZoom)}</div>
    </div>`;
}
