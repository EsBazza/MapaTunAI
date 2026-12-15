// Server-only SQL fragments for location qualities, built from the lists in ./display.ts.
import { Prisma } from '@prisma/client';
import { EXACT_PIN_QUALITIES, KEPT_QUALITIES } from './display';

const list = (qs: readonly string[]) => Prisma.raw(`(${qs.map((q) => `'${q}'`).join(', ')})`);

/** `IN ('GPS', …)`: use as `p."locationQuality" ${EXACT_PIN_IN}`. */
export const EXACT_PIN_IN = Prisma.sql`IN ${list(EXACT_PIN_QUALITIES)}`;
/** `IN ('MANUAL', 'CROWD')`: locations automated runs must keep. */
export const KEPT_IN = Prisma.sql`IN ${list(KEPT_QUALITIES)}`;
