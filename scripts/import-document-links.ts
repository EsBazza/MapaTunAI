/**
 * Fills in contract document links (contract agreement, notice to proceed,
 * notice of award, invitation to bid) from a saved copy of DPWH's project API.
 *
 * Source: the per-contract JSON files published in
 * github.com/csiiiv/dpwh-transparency-data-api-scraper
 * (projects-data/dpwh-projects-api/projects-json.tar.xz.001 + .002, cat'ed
 * together and unpacked). Each file holds DPWH's own `links` block. Reading
 * those files makes no request to DPWH.
 *
 * Only links to files on www.dpwh.gov.ph are kept: the archive.dpwh.gov.ph
 * links in the same data return 404. A link is only written where the column
 * is empty, so links already on record are never replaced. Projects without a
 * ContractDocument row are counted, not created.
 *
 * DRY RUN by default. Writing needs both flags, because .env may point at production:
 *   npx tsx --env-file=.env --tsconfig tsconfig.json scripts/import-document-links.ts <dir-of-json>
 *   npx tsx --env-file=.env --tsconfig tsconfig.json scripts/import-document-links.ts <dir-of-json> --apply --host=<db host>
 */
import fs from 'fs';
import path from 'path';
import { Prisma, PrismaClient } from '@prisma/client';

const args = process.argv.slice(2);
const DIR = args.find((a) => !a.startsWith('--'));
const APPLY = args.includes('--apply');
const HOST_ARG = args.find((a) => a.startsWith('--host='))?.slice('--host='.length);
const BATCH = 2000;
const ID = /^[A-Z0-9]{6,12}$/;

const prisma = new PrismaClient();

/** A link to a file on DPWH's main site, normalised (spaces encoded), or null. */
export function dpwhFileLink(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname !== 'www.dpwh.gov.ph') return null;
  if (!/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return null; // a file, not a page
  return url.href;
}

interface Links {
  id: string;
  ca: string | null;
  ntp: string | null;
  noa: string | null;
  adv: string | null;
}

function readLinks(dir: string): Links[] {
  const out: Links[] = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    let json: { data?: { contractId?: unknown; links?: Record<string, unknown> } };
    try {
      json = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    } catch {
      continue;
    }
    const data = json.data;
    const id = typeof data?.contractId === 'string' ? data.contractId.trim().toUpperCase() : '';
    if (!ID.test(id) || !data?.links) continue;
    const l = data.links;
    const row = {
      id,
      ca: dpwhFileLink(l.contractAgreement),
      ntp: dpwhFileLink(l.noticeToProceed),
      noa: dpwhFileLink(l.noticeOfAward),
      adv: dpwhFileLink(l.advertisement),
    };
    if (row.ca || row.ntp || row.noa || row.adv) out.push(row);
  }
  return out;
}

function checkHost() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const host = new URL(url).hostname;
  if (!HOST_ARG) throw new Error(`--apply needs --host=${host} to confirm which database to write to`);
  if (HOST_ARG !== host) throw new Error(`--host=${HOST_ARG} does not match DATABASE_URL host ${host}`);
  return host;
}

async function main() {
  if (!DIR || !fs.existsSync(DIR)) throw new Error('Usage: import-document-links.ts <dir-of-json> [--apply --host=<db host>]');
  console.log(APPLY ? `APPLY to ${checkHost()}` : 'DRY RUN (nothing is written to the database)');

  const links = readLinks(DIR);
  console.log(`Files with at least one www.dpwh.gov.ph document link: ${links.length.toLocaleString()}`);

  const existing = await prisma.contractDocument.findMany({
    select: { projectId: true, contractAgreementUrl: true, noticeToProceedUrl: true, noticeOfAwardUrl: true, advertisementUrl: true },
  });
  const byId = new Map(existing.map((d) => [d.projectId, d]));

  const updates: Links[] = [];
  let noRow = 0;
  const filled = { ca: 0, ntp: 0, noa: 0, adv: 0 };
  for (const l of links) {
    const d = byId.get(l.id);
    if (!d) {
      noRow++;
      continue;
    }
    const u: Links = {
      id: l.id,
      ca: d.contractAgreementUrl ? null : l.ca,
      ntp: d.noticeToProceedUrl ? null : l.ntp,
      noa: d.noticeOfAwardUrl ? null : l.noa,
      adv: d.advertisementUrl ? null : l.adv,
    };
    if (!(u.ca || u.ntp || u.noa || u.adv)) continue;
    if (u.ca) filled.ca++;
    if (u.ntp) filled.ntp++;
    if (u.noa) filled.noa++;
    if (u.adv) filled.adv++;
    updates.push(u);
  }

  console.log(`Projects to update: ${updates.length.toLocaleString()} (contract ${filled.ca}, NTP ${filled.ntp}, NOA ${filled.noa}, ad ${filled.adv})`);
  console.log(`In the files but with no ContractDocument row (skipped): ${noRow.toLocaleString()}`);
  for (const u of updates.slice(0, 5)) console.log(`  ${u.id}  ${u.ca ?? u.ntp ?? u.noa ?? u.adv}`);

  if (!APPLY) {
    console.log('Nothing was written. Re-run with --apply --host=<db host> to save.');
    return;
  }

  let done = 0;
  for (let i = 0; i < updates.length; i += BATCH) {
    const chunk = updates.slice(i, i + BATCH);
    const values = Prisma.join(chunk.map((u) => Prisma.sql`(${u.id}, ${u.ca}, ${u.ntp}, ${u.noa}, ${u.adv})`));
    // COALESCE keeps any link already on record.
    await prisma.$executeRaw`
      UPDATE "ContractDocument" AS d SET
        "contractAgreementUrl" = COALESCE(d."contractAgreementUrl", v.ca::text),
        "noticeToProceedUrl"   = COALESCE(d."noticeToProceedUrl",   v.ntp::text),
        "noticeOfAwardUrl"     = COALESCE(d."noticeOfAwardUrl",     v.noa::text),
        "advertisementUrl"     = COALESCE(d."advertisementUrl",     v.adv::text)
      FROM (VALUES ${values}) AS v(id, ca, ntp, noa, adv)
      WHERE d."projectId" = v.id::text`;
    done += chunk.length;
    process.stdout.write(`\rwritten ${done.toLocaleString()}/${updates.length.toLocaleString()}`);
  }
  console.log('\nDone. Project pages show the new links within 6 h, or POST /api/revalidate.');
}

if (process.argv[1]?.includes('import-document-links')) {
  main()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
