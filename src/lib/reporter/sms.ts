import { env } from '@/lib/env';
import { toSemaphoreNumber } from './phone';

/**
 * Sends the code through Semaphore. The phone number lives only in memory for
 * this call: it is never stored or logged.
 */
export async function sendOtpSms(e164: string, code: string, ttlMinutes: number): Promise<boolean> {
  try {
    const res = await fetch('https://api.semaphore.co/api/v4/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apikey: env.SEMAPHORE_API_KEY(),
        number: toSemaphoreNumber(e164),
        message: `Your MapaTunAI code is ${code}. It expires in ${ttlMinutes} minutes. Never share this code.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      // Log status only: the body can echo the destination number.
      console.error(`[sms] Semaphore returned ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[sms] Semaphore request failed:', err instanceof Error ? err.name : 'unknown');
    return false;
  }
}
