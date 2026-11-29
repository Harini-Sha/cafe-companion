/**
 * Minimal server-side Gemini client using the REST API with structured
 * (JSON-schema constrained) output. The API key never leaves the server.
 * Returns null on any failure so callers can fall back to demo logic.
 */
import { config } from '../config';

export interface GeminiTurn { role: 'user' | 'model'; text: string }

export async function geminiJSON<T>(opts: {
  system: string;
  turns: GeminiTurn[];
  schema: Record<string, unknown>;
  temperature?: number;
}): Promise<T | null> {
  if (!config.geminiApiKey) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': config.geminiApiKey },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: opts.turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
        generationConfig: {
          temperature: opts.temperature ?? 0.4,
          responseMimeType: 'application/json',
          responseSchema: opts.schema,
        },
      }),
    });
    if (!res.ok) {
      console.warn(`[gemini] HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return null;
    }
    const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    return JSON.parse(text) as T;
  } catch (err) {
    console.warn('[gemini] request failed:', (err as Error).message);
    return null;
  }
}
