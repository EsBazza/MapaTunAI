/**
 * Type-safe environment variable access.
 * All env vars are validated at import time.
 */

function getEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getOptionalEnvVar(name: string, defaultValue: string = ''): string {
  return process.env[name] ?? defaultValue;
}

/** Server-side only env vars */
export const env = {
  DATABASE_URL: () => getEnvVar('DATABASE_URL'),
  GEMINI_API_KEY: () => getEnvVar('GEMINI_API_KEY'),
  PSA_PSGC_TOKEN: () => getEnvVar('PSA_PSGC_TOKEN'),
  SEMAPHORE_API_KEY: () => getEnvVar('SEMAPHORE_API_KEY'),
  JWT_SECRET: () => getEnvVar('JWT_SECRET'),
  CRON_SECRET: () => getEnvVar('CRON_SECRET'),
  /** Keys the phone-number HMAC. Rotating it un-links every existing reporter. */
  PHONE_HASH_SECRET: () => getEnvVar('PHONE_HASH_SECRET'),
  /** Signs the 30-day reporter cookie. Rotating it signs everyone out. */
  REPORTER_SESSION_SECRET: () => getEnvVar('REPORTER_SESSION_SECRET'),
  /** Signs the moderator console cookie (12 hours). Rotating it signs every moderator out. */
  ADMIN_SESSION_SECRET: () => getEnvVar('ADMIN_SESSION_SECRET'),
  SUPABASE_URL: () => getOptionalEnvVar('NEXT_PUBLIC_SUPABASE_URL', ''),
  SUPABASE_SERVICE_ROLE_KEY: () => getOptionalEnvVar('SUPABASE_SERVICE_ROLE_KEY', ''),
  DEMO_OTP_BYPASS: () => getOptionalEnvVar('DEMO_OTP_BYPASS', 'false') === 'true',
  /**
   * Demo bypass is never allowed on the production deployment. VERCEL_ENV is the
   * right check: previews also run with NODE_ENV=production.
   */
  DEMO_OTP_ALLOWED: () =>
    getOptionalEnvVar('DEMO_OTP_BYPASS', 'false') === 'true' && process.env.VERCEL_ENV !== 'production',
} as const;
