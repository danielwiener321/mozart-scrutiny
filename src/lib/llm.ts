export async function callLLM(
  apiKey: string,
  provider: string,
  prompt: string,
  options?: { temperature?: number; maxTokens?: number; imageBase64?: string }
): Promise<string> {
  const temperature = options?.temperature ?? 0.3;
  const maxTokens = options?.maxTokens ?? 4000;

  if (provider === "openai") {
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
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: options?.imageBase64 ? "gpt-4o" : "gpt-4o-mini",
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
  } else if (provider === "anthropic") {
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

    const anthropicModel = options?.imageBase64
      ? "claude-sonnet-4-6-20250514"
      : "claude-haiku-4-5-20251001";
    console.log(`[scrutiny] LLM call starting: provider=anthropic model=${anthropicModel}`);
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: options?.imageBase64
          ? "claude-sonnet-4-6-20250514"
          : "claude-haiku-4-5-20251001",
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
  } else if (provider === "google") {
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

    const model = options?.imageBase64
      ? "gemini-2.0-flash"
      : "gemini-2.0-flash";
    console.log(`[scrutiny] LLM call starting: provider=google model=${model}`);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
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

  throw new Error(`Unsupported provider: ${provider}`);
}
