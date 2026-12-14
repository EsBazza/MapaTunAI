/**
 * Recomputes every project's warning signs (src/lib/ingest/flags.ts). The nightly
 * sync does the same; this runs it on its own. Company totals that count flags
 * (ContractorEntity.neverStartedCount) follow at the next import.
 *
 * Older imports wrote their own flags: for example "past deadline" was set on
 * exactly the cancelled contracts, which made every contractor's late count
 * equal its cancelled count.
 *
 *   npx tsx --env-file=.env scripts/ingest/recompute-flags.ts           # dry run: reads only, prints what would change
 *   npx tsx --env-file=.env scripts/ingest/recompute-flags.ts --apply   # writes
 */
import { PrismaClient } from '@prisma/client';
import { recomputeFlags } from '../../src/lib/ingest/flags';

const APPLY = process.argv.includes('--apply');
const prisma = new PrismaClient();

async function main() {
  console.log(APPLY ? 'Recomputing flags (WRITING).' : 'Dry run: nothing is written. Pass --apply to write.');
  const flags = await recomputeFlags(prisma, {
    apply: APPLY,
    onProgress: (n) => process.stdout.write(`\r  read ${n.toLocaleString()} projects`),
  });
  console.log('\n\nProjects by warning sign (stored → recomputed):');
  console.table(flags.totals.map((t) => ({ ...t, change: t.recomputed - t.stored })));
  console.log(`${flags.changes.length.toLocaleString()} projects ${APPLY ? 'changed' : 'would change'}.`);

  if (APPLY) console.log('\nDone. Regenerate the map data next: npm run generate:map');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
