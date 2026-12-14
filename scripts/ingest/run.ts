/**
 * Imports a download from scripts/ingest/fetch.py into the database:
 *  1. inserts new projects and updates changed ones (src/lib/ingest/upsert.ts)
 *  2. marks projects DPWH no longer lists (complete downloads only)
 *  3. recomputes warning signs (src/lib/ingest/flags.ts)
 *  4. rebuilds the contractor companies and their links (src/lib/ingest/contractor-entities.ts)
 *  5. refreshes area totals (src/lib/ingest/area-stats.ts)
 *  6. saves history snapshots (src/lib/ingest/snapshots.ts); the first run saves none
 *
 *   npx tsx --env-file=.env scripts/ingest/run.ts data/ingest/dpwh.ndjson           # dry run: reads only
 *   npx tsx --env-file=.env scripts/ingest/run.ts data/ingest/dpwh.ndjson --apply   # writes
 *
 * The dry run also works on a database without the pipeline tables; steps that
 * need them are skipped and say so.
 */
import fs from 'fs';
import readline from 'readline';
import { PrismaClient } from '@prisma/client';
import { buildProvinceLookup } from '../../src/lib/province-normalizer';
import { loadLocationContext } from '../../src/lib/location/context';
import { normalizeDpwhItem, type DpwhListItem, type NormalizedProject } from '../../src/lib/ingest/normalize';
import { planBatch, readStored, writeRows, type TrackedChanges } from '../../src/lib/ingest/upsert';
import { recomputeFlags } from '../../src/lib/ingest/flags';
import { refreshLegacyContractors } from '../../src/lib/ingest/legacy-contractors';
import { rebuildContractorEntities } from '../../src/lib/ingest/contractor-entities';
import { computeAreaStats, writeAreaStats } from '../../src/lib/ingest/area-stats';
import { writeSnapshots } from '../../src/lib/ingest/snapshots';

const BATCH = 2_000;
/** A complete download that lacks more than this share of our projects is treated as broken. */
const MAX_MISSING_SHARE = 0.05;

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const APPLY = args.includes('--apply');
const prisma = new PrismaClient();

interface Meta {
  complete?: boolean;
  totalCount?: number;
  source?: string;
}

const log = (msg: string) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${msg}`);

async function hasPipelineTables(): Promise<boolean> {
  const [row] = await prisma.$queryRaw<Array<{ t: string | null }>>`SELECT to_regclass('"SyncRun"')::text AS t`;
  return row.t !== null;
}

async function main() {
  if (!file || !fs.existsSync(file)) throw new Error('Usage: run.ts <download.ndjson> [--apply]');
  const meta: Meta = fs.existsSync(`${file}.meta.json`) ? JSON.parse(fs.readFileSync(`${file}.meta.json`, 'utf8')) : {};
  const complete = meta.complete === true;
  const pipeline = await hasPipelineTables();
  if (APPLY && !pipeline) throw new Error('This database has no pipeline tables yet. Run: npx prisma migrate deploy');

  log(APPLY ? 'Importing (WRITING).' : 'Dry run: nothing is written. Pass --apply to write.');
  log(`Download: ${file} (${complete ? 'complete' : 'partial'}, DPWH says ${meta.totalCount?.toLocaleString() ?? '?'} projects)`);

  const baseline = pipeline ? (await prisma.syncRun.count({ where: { status: 'SUCCEEDED' } })) === 0 : true;
  if (baseline) log('First run: no change history is saved this time.');

  const run = APPLY
    ? await prisma.syncRun.create({ data: { source: meta.source ?? 'dpwh', sourceTotal: meta.totalCount ?? null, baseline } })
    : null;
  const now = new Date();

  try {
    const provinces = await prisma.province.findMany({ select: { id: true, name: true } });
    const provinceOf = buildProvinceLookup(provinces);
    const locations = await loadLocationContext(prisma);
    const ctx = { provinceOf: (office: string) => provinceOf(office), resolve: locations.resolve };

    // 1. Projects
    const seen = new Set<string>();
    const inserted: string[] = [];
    const changed = new Map<string, TrackedChanges>();
    const rejected = new Map<string, number>();
    const fieldChanges = new Map<string, number>();
    let unchanged = 0;
    let fetched = 0;
    let batch: NormalizedProject[] = [];

    const flush = async () => {
      if (batch.length === 0) return;
      const stored = await readStored(prisma, batch.map((p) => p.id));
      const plan = planBatch(batch, stored, ctx);
      if (APPLY) await writeRows(prisma, plan.rows, now);
      inserted.push(...plan.inserted);
      for (const [id, c] of plan.changed) changed.set(id, c);
      unchanged += plan.unchanged;
      for (const [k, n] of plan.fieldCounts) fieldChanges.set(k, (fieldChanges.get(k) ?? 0) + n);
      batch = [];
      process.stdout.write(`\r  ${fetched.toLocaleString()} read, ${inserted.length.toLocaleString()} new, ${changed.size.toLocaleString()} changed`);
    };

    const lines = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity });
    for await (const line of lines) {
      if (!line.trim()) continue;
      fetched++;
      const r = normalizeDpwhItem(JSON.parse(line) as DpwhListItem);
      if (!r.ok) {
        rejected.set(r.reason, (rejected.get(r.reason) ?? 0) + 1);
        continue;
      }
      // DPWH's pages can shift while we read them; keep the first copy.
      if (seen.has(r.project.id)) continue;
      seen.add(r.project.id);
      batch.push(r.project);
      if (batch.length >= BATCH) await flush();
    }
    await flush();
    console.log();
    log(`Projects: ${seen.size.toLocaleString()} distinct of ${fetched.toLocaleString()} rows; ${inserted.length.toLocaleString()} new, ${changed.size.toLocaleString()} changed, ${unchanged.toLocaleString()} unchanged.`);
    if (rejected.size) log(`Rejected rows: ${JSON.stringify(Object.fromEntries(rejected))}`);
    if (fieldChanges.size) {
      console.table([...fieldChanges].sort((a, b) => b[1] - a[1]).map(([field, projects]) => ({ field, projects })));
    }
    const trackedChanged = [...changed].filter(([, c]) => Object.keys(c).length > 0).length;
    log(`${trackedChanged.toLocaleString()} changed projects moved in status, progress, money or dates.`);

    // 2. Projects DPWH no longer lists
    let missing: string[] = [];
    let returned: string[] = [];
    if (complete) {
      const all = await prisma.project.findMany({ select: { id: true } });
      const notSeen = all.map((p) => p.id).filter((id) => !seen.has(id));
      log(`${notSeen.length.toLocaleString()} of our ${all.length.toLocaleString()} projects are not in this download.`);
      if (notSeen.length > all.length * MAX_MISSING_SHARE) {
        log(`That is more than ${MAX_MISSING_SHARE * 100}%: treating the download as broken and marking none missing.`);
      } else if (pipeline) {
        const wasMissing = await prisma.project.findMany({ where: { missingSince: { not: null } }, select: { id: true } });
        const missingSet = new Set(wasMissing.map((p) => p.id));
        missing = notSeen.filter((id) => !missingSet.has(id));
        returned = wasMissing.map((p) => p.id).filter((id) => seen.has(id));
        log(`Newly missing: ${missing.length.toLocaleString()}. Back again: ${returned.length.toLocaleString()}.`);
        if (APPLY) {
          await prisma.project.updateMany({ where: { id: { in: missing } }, data: { missingSince: now } });
          await prisma.project.updateMany({ where: { id: { in: returned } }, data: { missingSince: null } });
        }
      }
    } else {
      log('Partial download: not checking for projects DPWH dropped.');
    }

    // 3. Warning signs
    const flags = await recomputeFlags(prisma, { apply: APPLY });
    log(`Warning signs: ${flags.changes.length.toLocaleString()} projects ${APPLY ? 'changed' : 'would change'}.`);
    console.table(flags.totals.map((t) => ({ ...t, change: t.recomputed - t.stored })));
    const legacy = await refreshLegacyContractors(prisma, { apply: APPLY });
    log(`Contractor list (old table): ${legacy.changed.toLocaleString()} of ${legacy.rows.toLocaleString()} rows ${APPLY ? 'updated' : 'would update'}.`);

    // 4. Contractor companies
    if (pipeline) {
      const e = await rebuildContractorEntities(prisma, { apply: APPLY });
      log(
        `Companies: ${e.entities.toLocaleString()} (${e.entitiesRemoved} removed); links ${e.links.toLocaleString()}, ` +
          `+${e.linksAdded.toLocaleString()} −${e.linksRemoved.toLocaleString()}; ${e.projectsWithoutContractor.toLocaleString()} projects name no company.`,
      );
    } else {
      log('Companies: skipped (no pipeline tables).');
    }

    // 5. Area totals
    const areas = await computeAreaStats(prisma);
    const country = areas.find((a) => a.level === 'COUNTRY');
    log(`Area totals: ${areas.length.toLocaleString()} areas; country ${country?.projects.toLocaleString()} projects, ${country?.flagged.toLocaleString()} flagged.`);
    if (APPLY) await writeAreaStats(prisma, areas);

    // 6. History
    let snapshots = 0;
    if (APPLY && run && !baseline) {
      snapshots = await writeSnapshots(prisma, {
        syncRunId: run.id,
        inserted,
        changed,
        flagChanges: new Map(flags.changes.map((c) => [c.id, c.before])),
        missing,
        returned,
      });
      log(`History: ${snapshots.toLocaleString()} snapshots.`);
    }

    if (run) {
      await prisma.syncRun.update({
        where: { id: run.id },
        data: {
          status: 'SUCCEEDED',
          finishedAt: new Date(),
          fetched,
          inserted: inserted.length,
          changed: changed.size,
          unchanged,
          rejected: [...rejected.values()].reduce((a, b) => a + b, 0),
          missing: missing.length,
        },
      });
    }
    log('Done.');
  } catch (err) {
    if (run) {
      await prisma.syncRun.update({
        where: { id: run.id },
        data: { status: 'FAILED', finishedAt: new Date(), error: String(err instanceof Error ? err.stack ?? err.message : err).slice(0, 4000) },
      });
    }
    throw err;
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
