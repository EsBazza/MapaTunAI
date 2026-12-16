/**
 * Checks the reviewed news list (src/data/news.ts) against the database: every
 * project, contractor and province an article is linked to must exist, so no
 * card points at a page that isn't there. Reads only.
 *
 *   npx tsx --env-file=.env scripts/news/check.ts
 *
 * Run it against production before merging a news change: the dev database
 * holds only part of the projects.
 */
import { PrismaClient } from '@prisma/client';
import { NEWS } from '../../src/data/news';
import { PROJECT_CATEGORIES } from '../../src/lib/constants';

const prisma = new PrismaClient();

async function main() {
  console.log(`Database: ${new URL(process.env.DATABASE_URL ?? '').hostname.split('.')[0]}`);
  const problems: string[] = [];
  for (const n of NEWS) {
    for (const id of n.about.projects ?? []) {
      const p = await prisma.project.findUnique({ where: { id }, select: { name: true } });
      if (!p) problems.push(`${n.id}: no project ${id}`);
      else console.log(`  ${n.id}: project ${id}  ${p.name.slice(0, 70)}`);
    }
    for (const id of n.about.contractors ?? []) {
      const c = await prisma.contractorEntity.findUnique({ where: { id }, select: { name: true } });
      if (!c) problems.push(`${n.id}: no contractor ${id}`);
      else console.log(`  ${n.id}: contractor ${id}  ${c.name}`);
    }
    for (const name of n.about.provinces ?? []) {
      const count = await prisma.province.count({ where: { name } });
      if (count === 0) problems.push(`${n.id}: no province named ${name}`);
    }
    for (const cat of n.about.categories ?? []) {
      if (!(PROJECT_CATEGORIES as readonly string[]).includes(cat)) problems.push(`${n.id}: unknown category ${cat}`);
    }
  }
  if (problems.length) {
    console.error(`\n${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log(`\nAll ${NEWS.length} articles point at records that exist.`);
  }
}

main().finally(() => prisma.$disconnect());
