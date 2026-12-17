import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { rateLimit as memoryRateLimit } from '@/lib/api';

/**
 * Shared rate limits. On Vercel each request can land on a different instance,
 * so an in-memory counter is not a real limit: production uses Upstash Redis.
 * Without Redis configured (local dev) it falls back to the in-memory limiter.
 */
type Window = `${number} ${'s' | 'm' | 'h' | 'd'}`;

export const LIMITS = {
  /** Code emails per address (keyed by its hash). */
  otpAddress: { tokens: 3, window: '15 m' },
  otpAddressDaily: { tokens: 8, window: '1 d' },
  /** Code emails per IP address. */
  otpIp: { tokens: 5, window: '1 h' },
  /**
   * All code emails, all users. Gmail suspends sending past about 500 a day, so
   * this stays under it. Override with EMAIL_DAILY_CAP.
   */
  emailGlobal: { tokens: Number(process.env.EMAIL_DAILY_CAP) || 400, window: '1 d' },
  /** Code confirmations per IP (each code also has its own 5-attempt limit). */
  verifyIp: { tokens: 20, window: '15 m' },
  upload: { tokens: 30, window: '1 h' },
  report: { tokens: 10, window: '1 d' },
  corroborate: { tokens: 40, window: '1 d' },
  /** "Help find this project" attempts (the rule itself allows 3 saved spots a day). */
  locate: { tokens: 10, window: '1 d' },
  ai: { tokens: 20, window: '10 m' },
  /**
   * Satellite photos built from Esri tiles, per IP. Only CDN misses reach the function; a
   * project page uses about a dozen. Generous because mobile carriers share IPs (CGNAT).
   */
  satellite: { tokens: 300, window: '10 m' },
} as const satisfies Record<string, { tokens: number; window: Window }>;

export type LimitName = keyof typeof LIMITS;

const UNIT_MS = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const;
function windowMs(w: Window): number {
  const [n, unit] = w.split(' ') as [string, keyof typeof UNIT_MS];
  return Number(n) * UNIT_MS[unit];
}

function redisFromEnv(): Redis | null {
  // The Vercel Marketplace Upstash integration uses KV_*; Upstash itself uses UPSTASH_*.
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}

let redis: Redis | null | undefined;
const limiters = new Map<LimitName, Ratelimit>();
let warned = false;

function limiterFor(name: LimitName): Ratelimit | null {
  if (redis === undefined) redis = redisFromEnv();
  if (!redis) {
    if (!warned && process.env.VERCEL_ENV === 'production') {
      console.error('[rate-limit] Upstash Redis is not configured; limits are per-instance only.');
    }
    warned = true;
    return null;
  }
  let limiter = limiters.get(name);
  if (!limiter) {
    const { tokens, window } = LIMITS[name];
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(tokens, window),
      prefix: `mtn:rl:${name}`,
      analytics: false,
    });
    limiters.set(name, limiter);
  }
  return limiter;
}

export interface LimitResult {
  success: boolean;
  /** Seconds until the caller may retry. */
  retryAfter: number;
}

export async function limit(name: LimitName, key: string): Promise<LimitResult> {
  const limiter = limiterFor(name);
  if (!limiter) {
    const ms = windowMs(LIMITS[name].window);
    const ok = memoryRateLimit(`${name}:${key}`, LIMITS[name].tokens, ms);
    return { success: ok, retryAfter: ok ? 0 : Math.ceil(ms / 1000) };
  }
  try {
    const res = await limiter.limit(key);
    return { success: res.success, retryAfter: Math.max(0, Math.ceil((res.reset - Date.now()) / 1000)) };
  } catch (err) {
    // Redis outage: fall back to the in-memory limit rather than opening the gate fully.
    console.error('[rate-limit] Redis error, using in-memory fallback:', err instanceof Error ? err.message : err);
    const ok = memoryRateLimit(`${name}:${key}`, LIMITS[name].tokens, windowMs(LIMITS[name].window));
    return { success: ok, retryAfter: ok ? 0 : 60 };
  }
}

/** Standard 429 with a Retry-After header. */
export function tooManyRequests(retryAfter: number, message = 'Too many requests. Please try again later.'): Response {
  return Response.json(
    { error: message, retryAfter },
    { status: 429, headers: { 'Retry-After': String(Math.max(1, retryAfter)) } }
  );
}
