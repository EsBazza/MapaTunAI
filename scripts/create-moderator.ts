/**
 * Create or update a moderation console account.
 *
 *   npm run admin:create -- someone@example.org            (role MODERATOR, random password printed once)
 *   npm run admin:create -- someone@example.org --admin    (role ADMIN)
 *   MODERATOR_PASSWORD='…' npm run admin:create -- someone@example.org
 *
 * Re-running for an existing email resets its password and role.
 * To remove access, change the role (e.g. to OFFICIAL) or delete the row.
 */
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const MIN_PASSWORD = 12;

async function main() {
  const args = process.argv.slice(2);
  const email = args.find((a) => !a.startsWith('--'))?.trim().toLowerCase();
  const role = args.includes('--admin') ? 'ADMIN' : 'MODERATOR';
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error('Usage: npm run admin:create -- <email> [--admin]');
    process.exit(1);
  }

  const given = process.env.MODERATOR_PASSWORD;
  if (given !== undefined && given.length < MIN_PASSWORD) {
    console.error(`MODERATOR_PASSWORD must be at least ${MIN_PASSWORD} characters.`);
    process.exit(1);
  }
  const password = given ?? randomBytes(15).toString('base64url');
  const passwordHash = await bcrypt.hash(password, 12);

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.agencyAccount.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (existing) {
      await prisma.agencyAccount.update({ where: { id: existing.id }, data: { passwordHash, role } });
      console.log(`Updated ${email}: role ${role}, password reset.`);
    } else {
      await prisma.agencyAccount.create({ data: { email, passwordHash, role, agencyName: 'MAPATUNAI' } });
      console.log(`Created ${email} with role ${role}.`);
    }
    if (given === undefined) {
      console.log(`Password (shown once, store it in a password manager): ${password}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
