import { LLMProvider, LLMOptions } from "./types";

export class AnthropicProvider implements LLMProvider {
  constructor(private apiKey: string) {}

  async call(prompt: string, options?: LLMOptions): Promise<string> {
    const maxTokens = options?.maxTokens ?? 4000;
    const content: Array<{ type: string; source?: unknown; text?: string }> = [];

    if (options?.imageBase64) {
      content.push({
        type: "image",
        source: {
          type: "base64",
          media_type: "image/png",
          data: options.imageBase64,
        },
      });
    }
    content.push({ type: "text", text: prompt });

    const model = options?.imageBase64
      ? "claude-sonnet-4-6-20250514"
      : "claude-haiku-4-5-20251001";

    console.log(`[scrutiny] LLM call starting: provider=anthropic model=${model}`);

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        messages: [{ role: "user", content }],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.log(`[scrutiny] LLM call failed: provider=anthropic status=${res.status} error=${errBody}`);
      throw new Error(`Anthropic API error ${res.status}: ${errBody}`);
    }

    console.log(`[scrutiny] LLM call success: provider=anthropic status=${res.status}`);
    const data = await res.json();
    return data.content[0].text;
  }
}
