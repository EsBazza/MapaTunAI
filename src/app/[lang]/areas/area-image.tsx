import { ImageResponse } from 'next/og';
import { findArea, levelLine, loadAreaDetail } from '@/lib/areas';
import { formatCurrency } from '@/lib/format';

export const AREA_IMAGE_SIZE = { width: 1200, height: 630 };

const NAVY_950 = '#011438';
const AMBER = '#ffb241';
const SIGNAL = '#f87171';

/** The default OG font may not include the peso sign, so spell it out. */
const peso = (n: number) => formatCurrency(n).replace('₱', 'PHP ');
const clamp = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t);

function Stat({ label, value, color = '#ffffff' }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ fontSize: 24, color: 'rgba(255,255,255,0.65)' }}>{label}</div>
      <div style={{ fontSize: 44, fontWeight: 700, color }}>{value}</div>
    </div>
  );
}

/** The link preview for an area's report card. */
export async function areaImage(segments: string[]) {
  const found = await findArea(...segments);
  const node = found?.chain[found.chain.length - 1];
  const d = node ? await loadAreaDetail(node.level, node.id) : null;
  const flaggedShare = d && d.projects > 0 ? (d.flagged / d.projects) * 100 : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          background: NAVY_950,
          color: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24 }}>
          <div style={{ display: 'flex', fontWeight: 700, color: AMBER, letterSpacing: 1 }}>MAPATUNAI</div>
          <div style={{ display: 'flex', color: 'rgba(255,255,255,0.65)' }}>{found ? levelLine(found.chain) : 'Area report'}</div>
        </div>
        <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1 }}>
          {node ? clamp(node.name, 70) : 'Area report'}
        </div>
        {d ? (
          <div style={{ display: 'flex', gap: 56 }}>
            <Stat label="Projects" value={d.projects.toLocaleString('en-PH')} />
            <Stat label="Contract amounts" value={peso(d.budgetPHP)} color={AMBER} />
            <Stat
              label="With warning signs"
              value={`${flaggedShare > 0 && flaggedShare < 10 ? flaggedShare.toFixed(1) : Math.round(flaggedShare)}%`}
              color={d.flagged ? SIGNAL : '#ffffff'}
            />
            <Stat label="Cancelled" value={d.terminated.toLocaleString('en-PH')} color={d.terminated ? SIGNAL : '#ffffff'} />
          </div>
        ) : (
          <div style={{ display: 'flex', fontSize: 28, color: 'rgba(255,255,255,0.7)' }}>DPWH projects, from the public record.</div>
        )}
      </div>
    ),
    { ...AREA_IMAGE_SIZE },
  );
}
