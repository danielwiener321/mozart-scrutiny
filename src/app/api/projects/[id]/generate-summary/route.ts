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
        temperature: 0.3,
        max_tokens: 2000,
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
        max_tokens: 2000,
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
          generationConfig: { temperature: 0.3, maxOutputTokens: 2000 },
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
    .select("id, name, url, description")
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

  // Fetch all knowledge sources
  const { data: items } = await supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(150);

  if (!items || items.length === 0) {
    return NextResponse.json(
      { error: "No knowledge items found. Crawl the website first." },
      { status: 400 }
    );
  }

  try {
    // Group items by source and type
    const bySource: Record<string, KnowledgeItem[]> = {};
    const byType: Record<string, KnowledgeItem[]> = {};
    for (const item of items as KnowledgeItem[]) {
      if (!bySource[item.source]) bySource[item.source] = [];
      bySource[item.source].push(item);
      if (!byType[item.type]) byType[item.type] = [];
      byType[item.type].push(item);
    }

    // Build context
    let context = `Product: ${project.name}\nURL: ${project.url || "N/A"}\nDescription: ${project.description || "N/A"}\n\n`;

    context += `Knowledge sources: ${Object.entries(bySource).map(([s, i]) => `${s} (${i.length})`).join(", ")}\n`;
    context += `Item types: ${Object.entries(byType).map(([t, i]) => `${t} (${i.length})`).join(", ")}\n\n`;

    // Pages
    const pages = byType["page"] || [];
    if (pages.length > 0) {
      context += "Pages crawled:\n";
      for (const p of pages.slice(0, 30)) {
        context += `- ${p.title || p.url}: `;
        if (p.content) {
          try {
            const parsed = JSON.parse(p.content);
            if (parsed.headings) context += `Headings: ${parsed.headings.slice(0, 5).join(", ")}`;
          } catch {
            context += p.content.substring(0, 100);
          }
        }
        context += "\n";
      }
    }

    // Features
    const features = byType["feature"] || [];
    if (features.length > 0) {
      context += "\nExtracted features:\n";
      for (const f of features.slice(0, 20)) {
        context += `- ${f.title}: ${f.content || ""}\n`;
      }
    }

    // Navigation
    const navItems = byType["navigation"] || [];
    if (navItems.length > 0) {
      context += "\nNavigation items:\n";
      for (const n of navItems.slice(0, 10)) {
        context += `- ${n.title}: ${n.content || ""}\n`;
      }
    }

    // Issues from integrations
    const issues = byType["issue"] || [];
    if (issues.length > 0) {
      context += "\nRecent issues/tickets:\n";
      for (const i of issues.slice(0, 10)) {
        context += `- ${i.title}\n`;
      }
    }

    const prompt = `Based on all the knowledge gathered about this product, write a comprehensive product overview summary.

${context}

Write a clear, structured product summary that covers:
1. What the product is and its primary purpose
2. Key features and capabilities
3. Main user flows and navigation structure
4. Target audience (if apparent)
5. Notable forms, CTAs, and interactive elements

Keep it concise (3-5 paragraphs). Write in third person. Do not use markdown headers.`;

    const summary = await callLLM(
      llmKey.api_key_encrypted,
      llmKey.provider,
      prompt
    );

    // Store summary on the project record
    const { error: updateError } = await supabase
      .from("projects")
      .update({ product_summary: summary })
      .eq("id", projectId);

    if (updateError) {
      return NextResponse.json(
        { error: `Failed to save summary: ${updateError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Summary generation failed" },
      { status: 500 }
    );
  }
}
