import { LLMProvider, LLMOptions } from "./types";

export class GoogleProvider implements LLMProvider {
  constructor(private apiKey: string) {}

  async call(prompt: string, options?: LLMOptions): Promise<string> {
    const temperature = options?.temperature ?? 0.3;
    const maxTokens = options?.maxTokens ?? 4000;
    const model = "gemini-2.0-flash";

    console.log(`[scrutiny] LLM call starting: provider=google model=${model}`);

    const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
    if (options?.imageBase64) {
      parts.push({
        inlineData: {
          mimeType: "image/png",
          data: options.imageBase64,
        },
      });
    }
    parts.push({ text: prompt });

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature, maxOutputTokens: maxTokens },
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text();
      console.log(`[scrutiny] LLM call failed: provider=google status=${res.status} error=${errBody}`);
      throw new Error(`Google API error ${res.status}: ${errBody}`);
    }

    console.log(`[scrutiny] LLM call success: provider=google status=${res.status}`);
    const data = await res.json();
    return data.candidates[0].content.parts[0].text;
  }
}
