'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { SnapSheet, type Snap } from '@/components/ui';
import { useIsDesktop } from '@/hooks/use-media-query';
import { formatCurrency } from '@/lib/format';
import { riskLabel, type SidebarPoint } from '../lib/map-types';
import { categoryInfo } from '../lib/pin-icons';
import { useDict } from '@/i18n/client';

interface ProjectSidebarProps {
  title: string;
  subtitle?: string;
  items: SidebarPoint[];
  total?: number;
  loading?: boolean;
  emptyText?: string;
  onSelectProject: (id: string) => void;
  onHoverProject?: (item: SidebarPoint | null) => void;
  onClose: () => void;
}

function distanceText(km: number) {
  return `${km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`} away`;
}

function ProjectRows({
  items,
  loading,
  emptyText,
  onSelectProject,
  onHoverProject,
}: Pick<ProjectSidebarProps, 'items' | 'loading' | 'emptyText' | 'onSelectProject' | 'onHoverProject'>) {
  const t = useDict().map;
  if (loading) {
    return (
      <ul className="divide-y divide-line" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="space-y-2 px-4 py-3">
            <div className="shimmer h-3 w-1/3 rounded" />
            <div className="shimmer h-4 w-5/6 rounded" />
          </li>
        ))}
      </ul>
    );
  }
  if (items.length === 0) return <p className="px-4 py-8 text-center text-sm text-ink-muted">{emptyText}</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => {
        const status = riskLabel(item.risk, item.done, t.risk);
        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelectProject(item.id)}
              onMouseEnter={() => onHoverProject?.(item)}
              onMouseLeave={() => onHoverProject?.(null)}
              className="flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors duration-150 hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none"
            >
              <span className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ backgroundColor: status.color }} aria-hidden="true" />
                  {status.text}
                </span>
                <span className="tabular">{t.workDonePct(Math.round(item.progress))}</span>
              </span>
              <span className="line-clamp-2 text-sm font-medium leading-snug text-ink">
                {item.name || t.project(item.id)}
              </span>
              <span className="flex items-center justify-between gap-2 text-xs">
                <span className="tabular font-semibold text-ink">{formatCurrency(item.budget)}</span>
                <span className="text-ink-subtle">
                  {item.distanceKm !== undefined ? t.away(item.distanceKm) : t.category[categoryInfo(item.category).key]}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The list of projects for the area or spot in focus. Side panel on desktop, draggable sheet on phones. */
export default function ProjectSidebar(props: ProjectSidebarProps) {
  const { title, subtitle, items, total, loading, onClose } = props;
  const isDesktop = useIsDesktop();
  const t = useDict().map;
  const [snap, setSnap] = useState<Snap>('half');

  // Escape closes the list
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const count = total ?? items.length;
  const countText = loading ? t.loading : t.sidebar.count(count, items.length);

  const header = (
    <div className="flex items-start justify-between gap-3 border-b border-line px-4 pb-3 md:pt-3">
      <div className="min-w-0">
        <h2 className="truncate text-base font-semibold text-ink">{title}</h2>
        <p className="tabular text-sm text-ink-muted">{countText}</p>
        {subtitle && !loading && <p className="mt-1 text-sm text-amber-ink">{subtitle}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t.sidebar.close}
        className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-sunken hover:text-ink"
      >
        <X className="size-5" aria-hidden="true" />
      </button>
    </div>
  );

  if (!isDesktop) {
    return (
      <SnapSheet label={title} snap={snap} onSnapChange={setSnap} header={header} peekHeight={104} topInset={68}>
        <ProjectRows {...props} />
      </SnapSheet>
    );
  }

  return (
    <aside
      aria-label={title}
      className="absolute bottom-36 right-4 top-4 z-20 flex w-[22rem] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-float)]"
    >
      {header}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <ProjectRows {...props} />
      </div>
    </aside>
  );
}
