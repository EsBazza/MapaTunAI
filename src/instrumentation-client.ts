import { initBotId } from 'botid/client/core';

// Routes checked with Vercel BotID on the server (see src/lib/bot-check.ts).
// The path and method here must match the server check exactly.
initBotId({
  protect: [
    { path: '/api/verify/start', method: 'POST' },
    { path: '/api/reports', method: 'POST' },
    { path: '/api/reports/*/corroborate', method: 'POST' },
    { path: '/api/projects/*/location', method: 'POST' },
  ],
});
