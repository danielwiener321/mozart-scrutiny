import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { provider, apiKey } = await req.json();

  if (!provider || !apiKey) {
    return NextResponse.json({ valid: false, error: "Missing provider or apiKey" }, { status: 400 });
  }

  try {
    let isValid = false;

    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      isValid = res.ok;
    } else if (provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 1,
          messages: [{ role: "user", content: "hi" }],
        }),
      });
      // 200 = works, 400 = key valid but bad request shape
      isValid = res.ok || res.status === 400;
    } else if (provider === "google") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`
      );
      isValid = res.ok;
    }

    return NextResponse.json({ valid: isValid });
  } catch {
    return NextResponse.json({ valid: false, error: "Validation request failed" });
  }
}
