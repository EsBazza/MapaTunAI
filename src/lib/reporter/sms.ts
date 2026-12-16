import { env } from '@/lib/env';
import { toSemaphoreNumber } from './phone';

/**
 * Sends verification codes through Semaphore (https://semaphore.co/docs).
 *
 * Semaphore answers HTTP 200 even when it refuses a request: an invalid API key,
 * for example, comes back as 200 `{"apikey":["The selected apikey is invalid."]}`.
 * So a send counts only when the body is a message record that the network
 * hasn't rejected. Codes go by the priority route: same fields as a normal
 * message, but it skips the queue, so the code arrives while it is still valid.
 *
 * The phone number lives only in memory for this call: it is never stored or
 * logged (digits are masked in anything we log).
 */

const API = 'https://api.semaphore.co/api/v4';
/** Semaphore message statuses that mean it will not arrive. */
const DEAD = new Set(['Failed', 'Refunded']);

export type SemaphoreResult = { ok: true; status: string } | { ok: false; reason: string };

/** Hide every digit, so a logged error can never carry a phone number. */
const maskDigits = (s: string) => s.replace(/\d/g, '#');

/** Reads a Semaphore send response. Exported for tests. */
export function readSendResponse(httpStatus: number, body: unknown): SemaphoreResult {
  const records = Array.isArray(body) ? body : body && typeof body === 'object' && 'message_id' in body ? [body] : null;
  const first = records?.[0] as { message_id?: unknown; status?: unknown } | undefined;
  if (httpStatus >= 200 && httpStatus < 300 && first && first.message_id != null) {
    const status = String(first.status ?? '');
    return DEAD.has(status) ? { ok: false, reason: `message ${status.toLowerCase()}` } : { ok: true, status };
  }
  // Errors come as { field: ["explanation", ...] } or a plain string.
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const parts = Object.entries(body as Record<string, unknown>).map(
      ([field, v]) => `${field}: ${maskDigits(Array.isArray(v) ? v.join(' ') : String(v))}`,
    );
    if (parts.length) return { ok: false, reason: `HTTP ${httpStatus}, ${parts.join('; ').slice(0, 200)}` };
  }
  return { ok: false, reason: `HTTP ${httpStatus}, ${maskDigits(typeof body === 'string' ? body : JSON.stringify(body) ?? '').slice(0, 120) || 'empty reply'}` };
}

export async function sendOtpSms(e164: string, code: string, ttlMinutes: number): Promise<boolean> {
  try {
    const res = await fetch(`${API}/priority`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        apikey: env.SEMAPHORE_API_KEY(),
        number: toSemaphoreNumber(e164),
        message: `Your MapaTunAI code is ${code}. It expires in ${ttlMinutes} minutes. Never share this code.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const text = await res.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // Not JSON: keep the text for the (masked) log line.
    }
    const result = readSendResponse(res.status, body);
    if (!result.ok) console.error(`[sms] Semaphore did not send: ${result.reason}`);
    return result.ok;
  } catch (err) {
    console.error('[sms] Semaphore request failed:', err instanceof Error ? err.name : 'unknown');
    return false;
  }
}

export type SmsHealth =
  | { ok: true; accountStatus: string; creditBalance: number | null }
  | { ok: false; reason: string };

/**
 * Whether the configured key works and how many credits are left (one credit
 * per normal text; the priority route uses two). Sends nothing.
 */
export async function smsHealth(): Promise<SmsHealth> {
  try {
    const res = await fetch(`${API}/account?apikey=${encodeURIComponent(env.SEMAPHORE_API_KEY())}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (res.ok && body && 'account_id' in body) {
      const credits = Number(body.credit_balance);
      return { ok: true, accountStatus: String(body.status ?? ''), creditBalance: Number.isFinite(credits) ? credits : null };
    }
    const read = readSendResponse(res.status, body);
    return { ok: false, reason: read.ok ? 'unexpected reply' : read.reason };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'request failed' };
  }
}
