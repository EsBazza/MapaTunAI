/**
 * Rebuilds ContractorEntity (one row per company) and ProjectContractor (which
 * companies hold which project) from every project's contractor field.
 * Companies are matched by PCAB licence number when DPWH gives one, so
 * spellings and former names collapse into one company and joint ventures
 * count once for each member.
 */
import { createHash } from 'crypto';
import { Prisma, type PrismaClient } from '@prisma/client';
import { normalizeStatus } from '@/lib/status';
import { contractorKey, parseContractorMembers } from './contractors';

const READ_BATCH = 10_000;
const WRITE_BATCH = 1_000;

interface Entity {
  key: string;
  pcabId: string | null;
  /** Spelling → projects that used it; the most used one becomes the name. */
  spellings: Map<string, number>;
  formerNames: Set<string>;
  revoked: boolean;
  totalContracts: number;
  totalValuePHP: number;
  progressSum: number;
  terminatedCount: number;
  neverStartedCount: number;
  jointCount: number;
}

export interface EntityRebuild {
  entities: number;
  links: number;
  linksAdded: number;
  linksRemoved: number;
  entitiesRemoved: number;
  projectsWithoutContractor: number;
}

/** Stable ids for URLs: "pcab-37172", or a short hash of the name when there is no licence number. */
export function entityId(key: string): string {
  if (key.startsWith('pcab:')) return `pcab-${key.slice(5)}`;
  return `n-${createHash('sha1').update(key).digest('hex').slice(0, 12)}`;
}

function mostUsed(spellings: Map<string, number>): string {
  let best = '';
  let n = -1;
  for (const [s, c] of spellings) if (c > n || (c === n && s < best)) [best, n] = [s, c];
  return best;
}

export async function rebuildContractorEntities(db: PrismaClient, { apply }: { apply: boolean }): Promise<EntityRebuild> {
  const entities = new Map<string, Entity>();
  /** "projectId contractorKey" → position */
  const wanted = new Map<string, number>();
  let withoutContractor = 0;
  let cursor: string | undefined;

  for (;;) {
    const rows = await db.project.findMany({
      take: READ_BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: 'asc' },
      select: { id: true, contractorRaw: true, budgetPHP: true, progress: true, status: true, flagNeverStarted: true },
    });
    if (rows.length === 0) break;
    cursor = rows[rows.length - 1].id;
    for (const p of rows) {
      const members = parseContractorMembers(p.contractorRaw);
      if (members.length === 0) withoutContractor++;
      const terminated = normalizeStatus(p.status) === 'Terminated';
      members.forEach((m, position) => {
        const key = contractorKey(m);
        let e = entities.get(key);
        if (!e) {
          e = {
            key, pcabId: m.pcabId, spellings: new Map(), formerNames: new Set(), revoked: false,
            totalContracts: 0, totalValuePHP: 0, progressSum: 0, terminatedCount: 0, neverStartedCount: 0, jointCount: 0,
          };
          entities.set(key, e);
        }
        e.spellings.set(m.normName, (e.spellings.get(m.normName) ?? 0) + 1);
        if (m.formerly) e.formerNames.add(m.formerly.toUpperCase());
        if (m.revoked) e.revoked = true;
        e.totalContracts++;
        e.totalValuePHP += p.budgetPHP;
        e.progressSum += p.progress;
        if (terminated) e.terminatedCount++;
        if (p.flagNeverStarted) e.neverStartedCount++;
        if (members.length > 1) e.jointCount++;
        wanted.set(`${p.id} ${key}`, position);
      });
    }
  }

  const result: EntityRebuild = {
    entities: entities.size,
    links: wanted.size,
    linksAdded: 0,
    linksRemoved: 0,
    entitiesRemoved: 0,
    projectsWithoutContractor: withoutContractor,
  };

  const existing = await db.contractorEntity.findMany({ select: { id: true, key: true } });
  const idOf = new Map(existing.map((e) => [e.key, e.id]));
  result.entitiesRemoved = existing.filter((e) => !entities.has(e.key)).length;

  if (!apply) {
    // Count link changes against what is stored, without writing.
    const keyOf = new Map(existing.map((e) => [e.id, e.key]));
    const stored = await db.projectContractor.findMany({ select: { projectId: true, contractorId: true, position: true } });
    const have = new Map(stored.map((l) => [`${l.projectId} ${keyOf.get(l.contractorId)}`, l.position]));
    for (const [k, pos] of wanted) if (have.get(k) !== pos) result.linksAdded++;
    for (const [k, pos] of have) if (wanted.get(k) !== pos) result.linksRemoved++;
    return result;
  }

  // Companies: insert new ones, refresh the rest.
  const list = [...entities.values()];
  for (let i = 0; i < list.length; i += WRITE_BATCH) {
    const values = Prisma.join(
      list.slice(i, i + WRITE_BATCH).map((e) => {
        const name = mostUsed(e.spellings);
        const aliases = [...new Set([...e.spellings.keys(), ...e.formerNames])].filter((a) => a !== name).sort();
        return Prisma.sql`(
          ${idOf.get(e.key) ?? entityId(e.key)}, ${e.key}, ${e.pcabId}, ${name}, ${name}, ${e.revoked}, ${aliases}::text[],
          ${e.totalContracts}::int, ${e.totalValuePHP}::float8, ${e.totalContracts ? e.progressSum / e.totalContracts : 0}::float8,
          ${e.terminatedCount}::int, ${e.neverStartedCount}::int, ${e.jointCount}::int, now()
        )`;
      }),
    );
    await db.$executeRaw`
      INSERT INTO "ContractorEntity" (
        "id", "key", "pcabId", "name", "normName", "revoked", "aliases",
        "totalContracts", "totalValuePHP", "avgProgress", "terminatedCount", "neverStartedCount", "jointCount", "updatedAt"
      )
      VALUES ${values}
      ON CONFLICT ("key") DO UPDATE SET
        "name" = EXCLUDED."name", "normName" = EXCLUDED."normName", "revoked" = EXCLUDED."revoked", "aliases" = EXCLUDED."aliases",
        "totalContracts" = EXCLUDED."totalContracts", "totalValuePHP" = EXCLUDED."totalValuePHP", "avgProgress" = EXCLUDED."avgProgress",
        "terminatedCount" = EXCLUDED."terminatedCount", "neverStartedCount" = EXCLUDED."neverStartedCount",
        "jointCount" = EXCLUDED."jointCount", "updatedAt" = EXCLUDED."updatedAt"`;
  }

  // Companies no project names any more (links go with them).
  const gone = existing.filter((e) => !entities.has(e.key)).map((e) => e.id);
  if (gone.length) await db.contractorEntity.deleteMany({ where: { id: { in: gone } } });

  // Links: compare with what is stored and change only the difference.
  const ids = await db.contractorEntity.findMany({ select: { id: true, key: true } });
  const keyOf = new Map(ids.map((e) => [e.id, e.key]));
  const idByKey = new Map(ids.map((e) => [e.key, e.id]));
  const stored = await db.projectContractor.findMany({ select: { projectId: true, contractorId: true, position: true } });
  const have = new Map(stored.map((l) => [`${l.projectId} ${keyOf.get(l.contractorId)}`, l]));

  const toRemove = stored.filter((l) => wanted.get(`${l.projectId} ${keyOf.get(l.contractorId)}`) !== l.position);
  const toAdd: Array<{ projectId: string; contractorId: string; position: number }> = [];
  for (const [k, position] of wanted) {
    if (have.get(k)?.position === position) continue;
    const [projectId, key] = [k.slice(0, k.indexOf(' ')), k.slice(k.indexOf(' ') + 1)];
    toAdd.push({ projectId, contractorId: idByKey.get(key)!, position });
  }
  for (let i = 0; i < toRemove.length; i += WRITE_BATCH) {
    const pairs = Prisma.join(toRemove.slice(i, i + WRITE_BATCH).map((l) => Prisma.sql`(${l.projectId}, ${l.contractorId})`));
    await db.$executeRaw`DELETE FROM "ProjectContractor" WHERE ("projectId", "contractorId") IN (${pairs})`;
  }
  for (let i = 0; i < toAdd.length; i += WRITE_BATCH) {
    await db.projectContractor.createMany({ data: toAdd.slice(i, i + WRITE_BATCH), skipDuplicates: true });
  }
  result.linksAdded = toAdd.length;
  result.linksRemoved = toRemove.length;
  return result;
}
