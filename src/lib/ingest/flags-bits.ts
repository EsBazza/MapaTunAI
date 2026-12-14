import type { AnomalyFlags } from '@/lib/anomaly-flags';

/**
 * Warning signs packed into one number, for history snapshots and the map
 * points file. Same bits as scripts/generate-map-data.ts and the map worker.
 */
export const FLAG_BITS = {
  flagOverpaid: 1,
  flagStalled: 2,
  flagNeverStarted: 4,
  flagOverdue: 8,
  flagPaymentPending: 16,
} as const satisfies Record<keyof AnomalyFlags, number>;

export function flagsToBits(f: AnomalyFlags): number {
  let bits = 0;
  for (const [key, bit] of Object.entries(FLAG_BITS) as Array<[keyof AnomalyFlags, number]>) if (f[key]) bits |= bit;
  return bits;
}

export function bitsToFlags(bits: number): AnomalyFlags {
  return {
    flagOverpaid: (bits & FLAG_BITS.flagOverpaid) !== 0,
    flagStalled: (bits & FLAG_BITS.flagStalled) !== 0,
    flagNeverStarted: (bits & FLAG_BITS.flagNeverStarted) !== 0,
    flagOverdue: (bits & FLAG_BITS.flagOverdue) !== 0,
    flagPaymentPending: (bits & FLAG_BITS.flagPaymentPending) !== 0,
  };
}
