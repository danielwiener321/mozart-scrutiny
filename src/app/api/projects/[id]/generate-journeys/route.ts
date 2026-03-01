import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface KnowledgeItem {
  id: string;
  title: string | null;
  content: string | null;
  type: string;
  source: string;
  url: string | null;
}

interface GeneratedJourney {
  name: string;
  persona: string;
  priority: "critical" | "high" | "medium" | "low";
  steps: { action: string; expected_outcome: string }[];
}

async function callLLM(
  apiKey: string,
  provider: string,
  prompt: string
): Promise<string> {
  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.4,
        max_tokens: 4000,
      }),
    });
    if (!res.ok) throw new Error(`OpenAI API error: ${res.status}`);
    const data = await res.json();
    return data.choices[0].message.content;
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
        max_tokens: 4000,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API error: ${res.status}`);
    const data = await res.json();
    return data.content[0].text;
  } else if (provider === "google") {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 4000 },
        }),
      }
    );
    if (!res.ok) throw new Error(`Google API error: ${res.status}`);
    const data = await res.json();
    return data.candidates[0].content.parts[0].text;
  }
  throw new Error(`Unsupported provider: ${provider}`);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, name, url, description, product_summary")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Get user's LLM key
  const { data: llmKeys } = await supabase
    .from("llm_keys")
    .select("provider, api_key_encrypted")
    .eq("user_id", user.id)
    .eq("is_valid", true)
    .limit(1);

  if (!llmKeys || llmKeys.length === 0) {
    return NextResponse.json(
      { error: "No valid LLM API key found. Add one in Settings." },
      { status: 400 }
    );
  }

  const llmKey = llmKeys[0];

  // Fetch knowledge items
  const { data: items } = await supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (!items || items.length === 0) {
    return NextResponse.json(
      { error: "No knowledge items found. Crawl the website and extract features first." },
      { status: 400 }
    );
  }

  try {
    // Build context from knowledge
    let context = `Product: ${project.name}\nURL: ${project.url || "N/A"}\n`;
    if (project.product_summary) {
      context += `\nProduct Summary:\n${project.product_summary}\n`;
    }

    const features = (items as KnowledgeItem[]).filter((i) =>
      ["feature", "navigation", "form", "cta"].includes(i.type)
    );
    const pages = (items as KnowledgeItem[]).filter((i) => i.type === "page");

    if (features.length > 0) {
      context += "\nExtracted features:\n";
      for (const f of features) {
        context += `- [${f.type}] ${f.title}: ${f.content || ""} (${f.url || ""})\n`;
      }
    }

    if (pages.length > 0) {
      context += "\nCrawled pages:\n";
      for (const p of pages.slice(0, 20)) {
        let info = p.title || p.url || "Untitled";
        if (p.content) {
          try {
            const parsed = JSON.parse(p.content);
            if (parsed.forms && parsed.forms.length > 0) {
              info += ` [has ${parsed.forms.length} form(s)]`;
            }
          } catch {
            // skip
          }
        }
        context += `- ${info}\n`;
      }
    }

    const prompt = `Based on this product knowledge, generate realistic user journeys that should be tested in a UX audit.

${context}

Generate 3-5 user journeys as a JSON array. Each journey should have:
- "name": descriptive journey name (e.g., "New user signup flow")
- "persona": who performs this journey (e.g., "New visitor", "Returning customer")
- "priority": one of "critical", "high", "medium", "low"
- "steps": array of 3-7 steps, each with:
  - "action": what the user does (e.g., "Click Sign Up button in the header")
  - "expected_outcome": what should happen (e.g., "Sign up form is displayed with email and password fields")

Focus on the most important user flows:
- Core product flows (signup, login, main features)
- Key conversion flows (purchase, subscribe, contact)
- Navigation and discovery flows

Return ONLY valid JSON array, no other text.`;

    const llmResponse = await callLLM(
      llmKey.api_key_encrypted,
      llmKey.provider,
      prompt
    );

    // Parse the response
    let journeys: GeneratedJourney[];
    try {
      const jsonMatch = llmResponse.match(/\[[\s\S]*\]/);
      if (!jsonMatch) throw new Error("No JSON array found in response");
      journeys = JSON.parse(jsonMatch[0]);
    } catch {
      return NextResponse.json(
        { error: "Failed to parse LLM response as JSON" },
        { status: 500 }
      );
    }

    // Validate and insert journeys
    const validPriorities = ["critical", "high", "medium", "low"];
    const insertedJourneys: { id: string; name: string; stepCount: number }[] = [];

    for (const journey of journeys) {
      const priority = validPriorities.includes(journey.priority)
        ? journey.priority
        : "medium";

      // Insert journey
      const { data: newJourney, error: journeyError } = await supabase
        .from("journeys")
        .insert({
          project_id: projectId,
          name: journey.name,
          persona: journey.persona || null,
          priority,
          auto_generated: true,
        })
        .select("id")
        .single();

      if (journeyError || !newJourney) continue;

      // Insert steps
      const steps = (journey.steps || []).map((step, idx) => ({
        journey_id: newJourney.id,
        step_order: idx + 1,
        action: step.action,
        expected_outcome: step.expected_outcome || "",
      }));

      if (steps.length > 0) {
        await supabase.from("journey_steps").insert(steps);
      }

      insertedJourneys.push({
        id: newJourney.id,
        name: journey.name,
        stepCount: steps.length,
      });
    }

    return NextResponse.json({
      journeysGenerated: insertedJourneys.length,
      journeys: insertedJourneys,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Journey generation failed" },
      { status: 500 }
    );
  }
}
