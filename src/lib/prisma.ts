import { PrismaClient } from '@prisma/client';

// One client per server instance. In development, reuse it across hot reloads so
// each edit doesn't open a new connection pool.
//
// Typed explicitly as PrismaClient: an earlier `require('.prisma/client')` fallback
// made this export `any`, which silently turned off type-checking for every query.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
