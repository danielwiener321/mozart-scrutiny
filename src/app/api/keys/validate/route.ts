export const maxDuration = 60;
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  console.log(`[scrutiny] POST /api/keys/validate — request received`);
  const { provider, apiKey } = await req.json();

  if (!provider || !apiKey) {
    console.log(`[scrutiny] POST /api/keys/validate — missing provider or apiKey`);
    return NextResponse.json({ valid: false, error: "Missing provider or apiKey" }, { status: 400 });
  }

  console.log(`[scrutiny] POST /api/keys/validate — validating provider=${provider}`);
  try {
    let isValid = false;

    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      isValid = res.ok;
      console.log(`[scrutiny] POST /api/keys/validate — openai status=${res.status} valid=${isValid}`);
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
      console.log(`[scrutiny] POST /api/keys/validate — anthropic status=${res.status} valid=${isValid}`);
    } else if (provider === "google") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`
      );
      isValid = res.ok;
      console.log(`[scrutiny] POST /api/keys/validate — google status=${res.status} valid=${isValid}`);
    }

    console.log(`[scrutiny] POST /api/keys/validate — result: valid=${isValid}`);
    return NextResponse.json({ valid: isValid });
  } catch (err) {
    console.log(`[scrutiny] POST /api/keys/validate — error: ${err instanceof Error ? err.message : err}`);
    return NextResponse.json({ valid: false, error: "Validation request failed" });
  }
}
