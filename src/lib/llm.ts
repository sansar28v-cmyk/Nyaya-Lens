import "server-only";
import type { ZodType } from "zod";

/**
 * Provider abstraction. LLMs here ONLY explain / summarise / parse search text.
 * They never decide eligibility — that is src/lib/rules.ts.
 */
export interface LLMProvider {
  name: string;
  generateText(prompt: string, system?: string): Promise<string>;
  generateJSON<T>(prompt: string, schema: ZodType<T>, system?: string): Promise<T>;
}

abstract class Base implements LLMProvider {
  abstract name: string;
  abstract generateText(prompt: string, system?: string): Promise<string>;
  async generateJSON<T>(prompt: string, schema: ZodType<T>, system?: string): Promise<T> {
    const raw = await this.generateText(`${prompt}\n\nRespond with a single JSON object only. No prose.`, system);
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("LLM returned no JSON");
    return schema.parse(JSON.parse(m[0]));
  }
}

class Gemini extends Base {
  name = "gemini";
  constructor(private key: string, private model: string) { super(); }
  async generateText(prompt: string, system?: string) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": this.key },
      body: JSON.stringify({ systemInstruction: system ? { parts: [{ text: system }] } : undefined, contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2 } }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const j = await res.json();
    return String(j?.candidates?.[0]?.content?.parts?.[0]?.text ?? "");
  }
}

class OpenRouter extends Base {
  name = "openrouter";
  constructor(private key: string, private model: string) { super(); }
  async generateText(prompt: string, system?: string) {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${this.key}` },
      body: JSON.stringify({ model: this.model, temperature: 0.2, messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: prompt }] }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
    const j = await res.json();
    return String(j?.choices?.[0]?.message?.content ?? "");
  }
}

export function getProvider(): LLMProvider | null {
  if (process.env.GEMINI_API_KEY) return new Gemini(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || "gemini-2.0-flash");
  if (process.env.OPENROUTER_API_KEY) return new OpenRouter(process.env.OPENROUTER_API_KEY, process.env.OPENROUTER_MODEL || "google/gemini-2.0-flash-001");
  return null;
}

export const SIMULATION_LABEL = "Demo simulation — AI provider not connected.";
