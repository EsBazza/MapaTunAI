import { NextRequest } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { DEFAULT_GEMINI_MODEL } from '@/lib/constants';
import { loadProjectForAi } from '@/lib/ai-project';
import { getClientIp } from '@/lib/api';
import { limit } from '@/lib/rate-limit';
import { SUMMARY_LANGS, type SummaryLang } from '@/lib/ai-summary';
import { ASK_PRESETS, QUESTION_MAX, buildAskPrompt, presetAnswer, type AskAnswer, type AskPreset } from '@/lib/ai-ask';

/**
 * POST /api/ai/ask  { projectId, lang, preset } | { projectId, lang, question }
 *
 * preset: answered from the record in code (instant, always right about the numbers).
 * question: the person's own words, answered by Gemini from the same facts only.
 * Always 200 with an AskAnswer, so the page can show something.
 */

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: { type: Type.STRING },
    followUps: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['answer', 'followUps'],
};

const OFF: Record<SummaryLang, string> = {
  en: "The AI can't answer typed questions right now. Try one of the questions above: those are answered straight from the record.",
  fil: 'Hindi makasagot ang AI sa mga isinulat na tanong ngayon. Subukan ang isa sa mga tanong sa itaas: sinasagot ang mga iyon mula mismo sa record.',
};

const clean = (s: unknown, max: number) => (typeof s === 'string' ? s.trim().slice(0, max) : '');

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const projectId = clean(body?.projectId, 40);
  const lang: SummaryLang = SUMMARY_LANGS.includes(body?.lang as SummaryLang) ? (body!.lang as SummaryLang) : 'en';
  const preset = ASK_PRESETS.includes(body?.preset as AskPreset) ? (body!.preset as AskPreset) : null;
  const question = clean(body?.question, QUESTION_MAX);
  if (!projectId || (!preset && question.length < 3)) {
    return Response.json({ error: 'Ask a question about this project.' }, { status: 400 });
  }

  const loaded = await loadProjectForAi(projectId).catch(() => null);
  if (!loaded) return Response.json({ error: 'Project not found' }, { status: 404 });
  const { facts } = loaded;

  if (preset) {
    const answer: AskAnswer = { answer: presetAnswer(preset, facts, lang), followUps: [], source: 'record' };
    return Response.json(answer);
  }

  const off: AskAnswer = { answer: OFF[lang], followUps: [], source: 'off' };
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json(off);
  const rl = await limit('ai', getClientIp(request));
  if (!rl.success) return Response.json(off);

  try {
    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.generateContent({
      model: DEFAULT_GEMINI_MODEL,
      contents: buildAskPrompt(facts, question, lang),
      config: { responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA, temperature: 0.2 },
    });
    const raw = JSON.parse(res.text ?? '{}') as { answer?: unknown; followUps?: unknown };
    const answer = clean(raw.answer, 1200);
    if (!answer) return Response.json(off);
    const followUps = Array.isArray(raw.followUps)
      ? raw.followUps.map((q) => clean(q, 80)).filter(Boolean).slice(0, 3)
      : [];
    return Response.json({ answer, followUps, source: 'ai' } satisfies AskAnswer);
  } catch (err) {
    console.warn('AI ask failed:', err instanceof Error ? err.message : err);
    return Response.json(off);
  }
}
