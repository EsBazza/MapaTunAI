import { createTransport } from 'nodemailer';
import { env } from '@/lib/env';

/**
 * Sends verification codes from a dedicated Gmail account over SMTP, signed in
 * with an app password (GMAIL_USER, GMAIL_APP_PASSWORD). Free, about 500
 * emails a day, and no domain of our own needed.
 *
 * The address lives only in memory for this call: it is never stored in our
 * database or logged. (Gmail keeps its own copy in the account's Sent folder.)
 */

export type CodeLang = 'en' | 'fil';

export type MailResult = { ok: true } | { ok: false; reason: string };

function transport() {
  return createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: env.GMAIL_USER(),
      // Google shows app passwords in groups of four: "abcd efgh ijkl mnop".
      pass: env.GMAIL_APP_PASSWORD().replace(/\s+/g, ''),
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

/** Never let an address or a password reach the logs: keep only the error's code and SMTP status. */
export function describeMailError(error: unknown): string {
  if (!error || typeof error !== 'object') return 'unknown error';
  const e = error as { code?: unknown; responseCode?: unknown; command?: unknown };
  const parts = [e.code, e.responseCode, e.command].filter((p) => typeof p === 'string' || typeof p === 'number');
  return parts.length ? parts.join(' ') : 'unknown error';
}

const COPY: Record<CodeLang, { subject: (c: string) => string; intro: string; expires: (m: number) => string; ignore: string }> = {
  en: {
    subject: (c) => `${c} is your MapaTunAI code`,
    intro: 'Your MapaTunAI code:',
    expires: (m) => `It expires in ${m} minutes. Never share this code with anyone.`,
    ignore: "If you didn't ask for this code, you can ignore this email.",
  },
  fil: {
    subject: (c) => `${c} ang code mo sa MapaTunAI`,
    intro: 'Ang code mo sa MapaTunAI:',
    expires: (m) => `Mag-e-expire ito sa loob ng ${m} minuto. Huwag itong ibigay kahit kanino.`,
    ignore: 'Kung hindi ikaw ang humingi ng code na ito, huwag na itong pansinin.',
  },
};

/** Exported for tests. The code is always six digits, so it is safe to put in HTML as is. */
export function buildCodeEmail(code: string, ttlMinutes: number, lang: CodeLang) {
  const copy = COPY[lang] ?? COPY.en;
  const text = [`${copy.intro} ${code}`, copy.expires(ttlMinutes), copy.ignore].join('\n\n');
  const html = `<!doctype html><html><body style="margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<p style="margin:0 0 8px;font-size:16px">${copy.intro}</p>
<p style="margin:0 0 16px;font-size:32px;font-weight:700;letter-spacing:6px">${code}</p>
<p style="margin:0 0 8px;font-size:14px">${copy.expires(ttlMinutes)}</p>
<p style="margin:0;font-size:13px;color:#6b7280">${copy.ignore}</p>
</body></html>`;
  return { subject: copy.subject(code), text, html };
}

export async function sendOtpEmail(to: string, code: string, ttlMinutes: number, lang: CodeLang): Promise<MailResult> {
  try {
    const { subject, text, html } = buildCodeEmail(code, ttlMinutes, lang);
    await transport().sendMail({ from: { name: 'MapaTunAI', address: env.GMAIL_USER() }, to, subject, text, html });
    return { ok: true };
  } catch (error) {
    const reason = describeMailError(error);
    console.error('[mailer] send failed:', reason);
    return { ok: false, reason };
  }
}

/** Signs in to Gmail without sending anything, so the owner can check codes will go out. */
export async function emailHealth(): Promise<MailResult> {
  try {
    await transport().verify();
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error instanceof Error && /Missing required/.test(error.message) ? error.message : describeMailError(error) };
  }
}
