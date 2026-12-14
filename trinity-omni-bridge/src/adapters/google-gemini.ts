import { BridgeAdapter, Env } from "../types";
import { hasSecretBinding, resolveSecret } from "../secrets";

export const googleGeminiAdapter: BridgeAdapter = {
  id: "google",
  name: "Google Gemini & AI Studio Adapter",
  description: "Gemini 2.5 Flash / 2.5 Pro inference via Google Generative Language API (AI Studio)",
  actions: ["generate_content", "chat", "models", "embed"],

  isConfigured(env: Env): boolean {
    return hasSecretBinding(env.GOOGLE_API_KEY, env.GOOGLE_SECRET_ALT, env.GOOGLE_SECRET);
  },

  async execute(action: string, payload: Record<string, unknown>, env: Env): Promise<unknown> {
    const apiKey = await resolveSecret(env.GOOGLE_API_KEY, env.GOOGLE_SECRET_ALT, env.GOOGLE_SECRET);
    if (!apiKey) throw new Error("Missing GOOGLE_API_KEY / GOOGLE_SECRET_ALT / GOOGLE_SECRET");

    if (action === "models") {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=30", {
        headers: { "x-goog-api-key": apiKey },
      });
      if (!res.ok) throw new Error(`Google Gemini HTTP ${res.status}`);
      return await res.json();
    }

    const model = String(payload.model || "gemini-2.5-flash").replace(/^models\//, "");
    const prompt = String(payload.prompt || payload.text || "");
    const contents = Array.isArray(payload.contents)
      ? payload.contents
      : [{ role: "user", parts: [{ text: prompt }] }];

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents,
        systemInstruction: payload.system
          ? { parts: [{ text: String(payload.system) }] }
          : undefined,
      }),
    });

    if (!res.ok) {
      throw new Error(`Google Gemini HTTP ${res.status}`);
    }

    return await res.json();
  },
};
