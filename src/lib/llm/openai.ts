import { LLMProvider, LLMOptions } from "./types";

export class OpenAIProvider implements LLMProvider {
  constructor(private apiKey: string) {}

  async call(prompt: string, options?: LLMOptions): Promise<string> {
    const temperature = options?.temperature ?? 0.3;
    const maxTokens = options?.maxTokens ?? 4000;
    const model = options?.imageBase64 ? "gpt-4o" : "gpt-4o-mini";

    console.log(`[scrutiny] LLM call starting: provider=openai model=${model}`);

    const messages: Array<{ role: string; content: unknown }> = [];
    if (options?.imageBase64) {
      messages.push({
        role: "user",
        content: [
          { type: "text", text: prompt },
          {
            type: "image_url",
            image_url: {
              url: `data:image/png;base64,${options.imageBase64}`,
              detail: "high",
            },
          },
        ],
      });
    } else {
      messages.push({ role: "user", content: prompt });
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.log(`[scrutiny] LLM call failed: provider=openai status=${res.status} error=${errBody}`);
      throw new Error(`OpenAI API error ${res.status}: ${errBody}`);
    }

    console.log(`[scrutiny] LLM call success: provider=openai status=${res.status}`);
    const data = await res.json();
    return data.choices[0].message.content;
  }
}
