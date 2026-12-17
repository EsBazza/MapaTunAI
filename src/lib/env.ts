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
  /** Dormant: SMS codes are off while codes go by email. */
  SEMAPHORE_API_KEY: () => getEnvVar('SEMAPHORE_API_KEY'),
  /** The dedicated Gmail account that sends verification codes. */
  GMAIL_USER: () => getEnvVar('GMAIL_USER'),
  /** A Google app password for GMAIL_USER (needs 2-step verification on that account). */
  GMAIL_APP_PASSWORD: () => getEnvVar('GMAIL_APP_PASSWORD'),
  CRON_SECRET: () => getEnvVar('CRON_SECRET'),
  /** Keys the reporter HMAC (email, formerly phone). Rotating it un-links every existing reporter. */
  PHONE_HASH_SECRET: () => getEnvVar('PHONE_HASH_SECRET'),
  /** Signs the 30-day reporter cookie. Rotating it signs everyone out. */
  REPORTER_SESSION_SECRET: () => getEnvVar('REPORTER_SESSION_SECRET'),
  DEMO_OTP_BYPASS: () => getOptionalEnvVar('DEMO_OTP_BYPASS', 'false') === 'true',
  /**
   * Demo bypass is never allowed on the production deployment. VERCEL_ENV is the
   * right check: previews also run with NODE_ENV=production.
   */
  DEMO_OTP_ALLOWED: () =>
    getOptionalEnvVar('DEMO_OTP_BYPASS', 'false') === 'true' && process.env.VERCEL_ENV !== 'production',
} as const;
