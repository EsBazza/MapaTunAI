import { ImageResponse } from 'next/og';
import { formatCurrency } from '@/lib/format';
import { loadContractor } from '@/lib/contractors';

export const alt = 'Contractor summary: money won, projects, work done and cancelled contracts';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
// Totals change only with an import; re-render at most hourly.
export const revalidate = 3600;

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

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await loadContractor(decodeURIComponent(id));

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
          <div style={{ display: 'flex', color: 'rgba(255,255,255,0.65)' }}>
            {c?.pcabId ? `Contractor · PCAB ${c.pcabId}` : 'Contractor'}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', fontSize: 56, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1 }}>
            {c ? clamp(c.name, 90) : 'Contractor'}
          </div>
          {c?.revoked && <div style={{ display: 'flex', fontSize: 28, color: SIGNAL }}>Licence marked revoked</div>}
        </div>
        {c ? (
          <div style={{ display: 'flex', gap: 56 }}>
            <Stat label="Won in total" value={peso(c.totalValuePHP)} color={AMBER} />
            <Stat label="Projects" value={c.totalContracts.toLocaleString('en-PH')} />
            <Stat label="Average work done" value={`${Math.round(c.avgProgress)}%`} />
            <Stat label="Cancelled" value={c.terminatedCount.toLocaleString('en-PH')} color={c.terminatedCount ? SIGNAL : '#ffffff'} />
          </div>
        ) : (
          <div style={{ display: 'flex', fontSize: 28, color: 'rgba(255,255,255,0.7)' }}>DPWH contracts, from the public record.</div>
        )}
      </div>
    ),
    { ...size }
  );
}
