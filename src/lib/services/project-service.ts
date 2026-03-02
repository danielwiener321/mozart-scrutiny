import { createHash } from "crypto";
import { callLLM } from "@/lib/llm/index";

interface KnowledgeItem {
  id: string;
  title: string | null;
  content: string | null;
  type: string;
  source: string;
  url: string | null;
  metadata?: Record<string, unknown>;
}

interface ExtractedFeature {
  name: string;
  description: string;
  type: "feature" | "navigation" | "form" | "cta";
  page_url?: string;
}

interface GeneratedJourney {
  name: string;
  persona: string;
  priority: "critical" | "high" | "medium" | "low";
  steps: { action: string; expected_outcome: string }[];
}

export async function getProject(params: {
  projectId: string;
  supabase: any;
}): Promise<any> {
  const { projectId, supabase } = params;

  const { data: project, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .single();

  if (error || !project) throw new Error("Project not found");

  const [journeysRes, auditsRes, knowledgeRes] = await Promise.all([
    supabase
      .from("journeys")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId),
    supabase
      .from("audits")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId),
    supabase
      .from("knowledge_items")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId),
  ]);

  return {
    ...project,
    _counts: {
      journeys: journeysRes.count || 0,
      audits: auditsRes.count || 0,
      knowledgeItems: knowledgeRes.count || 0,
    },
  };
}

export async function deleteProject(params: {
  projectId: string;
  supabase: any;
}): Promise<void> {
  const { projectId, supabase } = params;

  const { data: audits } = await supabase
    .from("audits")
    .select("id")
    .eq("project_id", projectId);
  if (audits && audits.length > 0) {
    await supabase
      .from("findings")
      .delete()
      .in("audit_id", audits.map((a: any) => a.id));
  }
  await supabase.from("audits").delete().eq("project_id", projectId);

  const { data: journeys } = await supabase
    .from("journeys")
    .select("id")
    .eq("project_id", projectId);
  if (journeys && journeys.length > 0) {
    await supabase
      .from("journey_steps")
      .delete()
      .in("journey_id", journeys.map((j: any) => j.id));
  }
  await supabase.from("journeys").delete().eq("project_id", projectId);
  await supabase.from("knowledge_items").delete().eq("project_id", projectId);
  await supabase.from("crawl_jobs").delete().eq("project_id", projectId);
  await supabase.from("integrations").delete().eq("project_id", projectId);

  const { error } = await supabase.from("projects").delete().eq("id", projectId);
  if (error) throw new Error(error.message);
}

export async function extractFeatures(params: {
  projectId: string;
  provider: string;
  apiKey: string;
  supabase: any;
}): Promise<{ featuresExtracted: number; features: { name: string; type: string }[] }> {
  const { projectId, provider, apiKey, supabase } = params;

  const { data: project } = await supabase
    .from("projects")
    .select("id, name, url")
    .eq("id", projectId)
    .single();

  if (!project) throw new Error("Project not found");

  const { data: items } = await supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url, metadata")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (!items || items.length === 0) {
    throw new Error("No knowledge items found. Crawl the website first.");
  }

  const pagesContext = (items as KnowledgeItem[])
    .map((item) => {
      let contentSummary = item.title || item.url || "Untitled";
      if (item.content) {
        try {
          const parsed = JSON.parse(item.content);
          if (parsed.headings) {
            contentSummary += `\nHeadings: ${parsed.headings.slice(0, 10).join(", ")}`;
          }
          if (parsed.forms && parsed.forms.length > 0) {
            contentSummary += `\nForms: ${parsed.forms.map((f: { action: string; fields: string[] }) => `${f.action || "form"} (${f.fields.join(", ")})`).join("; ")}`;
          }
        } catch {
          contentSummary += `\nContent: ${item.content.substring(0, 200)}`;
        }
      }
      return `- [${item.type}] ${contentSummary} (${item.url || "no url"})`;
    })
    .join("\n");

  const prompt = `Analyze this website's crawled data and extract product features, user flows, and navigation structure.

Website: ${project.name} (${project.url || "unknown URL"})

Crawled pages and content:
${pagesContext}

Extract and return a JSON array of features. Each feature should have:
- "name": short feature name
- "description": brief description of the feature
- "type": one of "feature", "navigation", "form", "cta"
- "page_url": the URL where this feature was found (if applicable)

Focus on:
1. Product features (login, signup, search, checkout, etc.)
2. User flows (multi-step processes)
3. Navigation structure (main nav, footer nav, sidebar)
4. Forms and CTAs

Return ONLY valid JSON array, no other text.`;

  const llmResponse = await callLLM(apiKey, provider, prompt, {
    temperature: 0.3,
    maxTokens: 4000,
  });

  let features: ExtractedFeature[];
  const jsonMatch = llmResponse.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("Failed to parse LLM response as JSON");
  features = JSON.parse(jsonMatch[0]);

  await supabase
    .from("knowledge_items")
    .delete()
    .eq("project_id", projectId)
    .in("type", ["feature", "navigation", "form", "cta"]);

  const featureItems = features.map((f) => ({
    project_id: projectId,
    source: "crawl" as const,
    type: (["feature", "navigation", "form", "cta"].includes(f.type)
      ? f.type
      : "feature") as "feature" | "navigation" | "form" | "cta",
    title: f.name,
    content: f.description,
    url: f.page_url || null,
    metadata: { extracted_by: provider, extracted_at: new Date().toISOString() },
  }));

  if (featureItems.length > 0) {
    const { error: insertError } = await supabase
      .from("knowledge_items")
      .insert(featureItems);

    if (insertError) {
      throw new Error(`Failed to store features: ${insertError.message}`);
    }
  }

  return {
    featuresExtracted: featureItems.length,
    features: features.map((f) => ({ name: f.name, type: f.type })),
  };
}

export async function generateJourneys(params: {
  projectId: string;
  provider: string;
  apiKey: string;
  supabase: any;
}): Promise<{ journeysGenerated: number; journeys: { id: string; name: string; stepCount: number }[] }> {
  const { projectId, provider, apiKey, supabase } = params;

  const { data: project } = await supabase
    .from("projects")
    .select("id, name, url, description, product_summary")
    .eq("id", projectId)
    .single();

  if (!project) throw new Error("Project not found");

  const { data: items } = await supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (!items || items.length === 0) {
    throw new Error("No knowledge items found. Crawl the website and extract features first.");
  }

  // Fetch existing journeys for dedup
  const { data: existingJourneys } = await supabase
    .from("journeys")
    .select("id, name, persona, priority")
    .eq("project_id", projectId);

  const existingFingerprints = new Set<string>();
  if (existingJourneys && existingJourneys.length > 0) {
    for (const ej of existingJourneys) {
      const { data: ejSteps } = await supabase
        .from("journey_steps")
        .select("action")
        .eq("journey_id", ej.id)
        .order("step_order");
      const stepsStr = (ejSteps || []).map((s: { action: string }) => s.action).join("|");
      const fp = createHash("sha256")
        .update((ej.name || "").toLowerCase() + (ej.persona || "").toLowerCase() + stepsStr)
        .digest("hex");
      existingFingerprints.add(fp);
    }
  }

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

  // Include existing journeys as context so LLM generates only NEW ones
  let existingJourneysContext = "";
  if (existingJourneys && existingJourneys.length > 0) {
    existingJourneysContext = "\nExisting journeys (DO NOT regenerate these, generate only NEW ones):\n";
    for (const ej of existingJourneys) {
      existingJourneysContext += `- "${ej.name}" (persona: ${ej.persona || "N/A"}, priority: ${ej.priority})\n`;
    }
  }

  const prompt = `Based on this product knowledge, generate realistic user journeys that should be tested in a UX audit.

${context}
${existingJourneysContext}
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
${existingJourneysContext ? "\nIMPORTANT: Do NOT generate journeys that duplicate the existing ones listed above. Generate only NEW, different journeys." : ""}
Return ONLY valid JSON array, no other text.`;

  const llmResponse = await callLLM(apiKey, provider, prompt, {
    temperature: 0.4,
    maxTokens: 4000,
  });

  let journeys: GeneratedJourney[];
  const jsonMatch = llmResponse.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("Failed to parse LLM response as JSON");
  journeys = JSON.parse(jsonMatch[0]);

  const validPriorities = ["critical", "high", "medium", "low"];
  const insertedJourneys: { id: string; name: string; stepCount: number }[] = [];

  for (const journey of journeys) {
    // Dedup: check fingerprint against existing journeys
    const stepsStr = (journey.steps || []).map((s) => s.action).join("|");
    const fp = createHash("sha256")
      .update((journey.name || "").toLowerCase() + (journey.persona || "").toLowerCase() + stepsStr)
      .digest("hex");

    if (existingFingerprints.has(fp)) {
      continue; // Skip duplicate journey
    }

    const priority = validPriorities.includes(journey.priority)
      ? journey.priority
      : "medium";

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

    const steps = (journey.steps || []).map((step, idx) => ({
      journey_id: newJourney.id,
      step_order: idx + 1,
      action: step.action,
      expected_outcome: step.expected_outcome || "",
    }));

    if (steps.length > 0) {
      await supabase.from("journey_steps").insert(steps);
    }

    existingFingerprints.add(fp);
    insertedJourneys.push({
      id: newJourney.id,
      name: journey.name,
      stepCount: steps.length,
    });
  }

  return { journeysGenerated: insertedJourneys.length, journeys: insertedJourneys };
}

export async function generateSummary(params: {
  projectId: string;
  provider: string;
  apiKey: string;
  supabase: any;
}): Promise<{ summary: string }> {
  const { projectId, provider, apiKey, supabase } = params;

  const { data: project } = await supabase
    .from("projects")
    .select("id, name, url, description")
    .eq("id", projectId)
    .single();

  if (!project) throw new Error("Project not found");

  const { data: items } = await supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(150);

  if (!items || items.length === 0) {
    throw new Error("No knowledge items found. Crawl the website first.");
  }

  const bySource: Record<string, KnowledgeItem[]> = {};
  const byType: Record<string, KnowledgeItem[]> = {};
  for (const item of items as KnowledgeItem[]) {
    if (!bySource[item.source]) bySource[item.source] = [];
    bySource[item.source].push(item);
    if (!byType[item.type]) byType[item.type] = [];
    byType[item.type].push(item);
  }

  let context = `Product: ${project.name}\nURL: ${project.url || "N/A"}\nDescription: ${project.description || "N/A"}\n\n`;
  context += `Knowledge sources: ${Object.entries(bySource).map(([s, i]) => `${s} (${i.length})`).join(", ")}\n`;
  context += `Item types: ${Object.entries(byType).map(([t, i]) => `${t} (${i.length})`).join(", ")}\n\n`;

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

  const features = byType["feature"] || [];
  if (features.length > 0) {
    context += "\nExtracted features:\n";
    for (const f of features.slice(0, 20)) {
      context += `- ${f.title}: ${f.content || ""}\n`;
    }
  }

  const navItems = byType["navigation"] || [];
  if (navItems.length > 0) {
    context += "\nNavigation items:\n";
    for (const n of navItems.slice(0, 10)) {
      context += `- ${n.title}: ${n.content || ""}\n`;
    }
  }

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

  const summary = await callLLM(apiKey, provider, prompt, {
    temperature: 0.3,
    maxTokens: 2000,
  });

  const { error: updateError } = await supabase
    .from("projects")
    .update({ product_summary: summary })
    .eq("id", projectId);

  if (updateError) {
    throw new Error(`Failed to save summary: ${updateError.message}`);
  }

  return { summary };
}
