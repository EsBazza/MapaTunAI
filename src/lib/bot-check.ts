import { checkBotId } from 'botid/server';

/**
 * True when Vercel BotID says this request did not come from a real browser
 * running our page. Off Vercel (`next start`, tests) BotID has no OIDC token,
 * so the check is skipped there; local `next dev` returns "human" by design.
 *
 * Every route that calls this must also be listed in src/instrumentation-client.ts,
 * or every request to it is reported as a bot.
 */
export async function isBotRequest(): Promise<boolean> {
  if (!process.env.VERCEL) return false;
  try {
    const verdict = await checkBotId();
    return verdict.isBot && !verdict.bypassed;
  } catch (err) {
    // Fail open on BotID outages: rate limits and email verification still apply.
    console.error('[botid] check failed:', err instanceof Error ? err.message : err);
    return false;
  }
}
