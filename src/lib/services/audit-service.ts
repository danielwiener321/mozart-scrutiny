import { callLLM } from "@/lib/llm/index";

interface FindingFromAI {
  severity: "critical" | "major" | "minor" | "cosmetic";
  category: "functional" | "ux" | "accessibility" | "performance" | "visual";
  title: string;
  description: string;
  suggested_fix: string;
  heuristic: string;
}

interface KnowledgeItem {
  id: string;
  title: string | null;
  content: string | null;
  type: string;
  source: string;
  url: string | null;
  metadata: Record<string, unknown>;
}

const NIELSEN_HEURISTICS = [
  "Visibility of System Status",
  "Match Between System and Real World",
  "User Control and Freedom",
  "Consistency and Standards",
  "Error Prevention",
  "Recognition Rather Than Recall",
  "Flexibility and Efficiency of Use",
  "Aesthetic and Minimalist Design",
  "Help Users Recognize, Diagnose, and Recover from Errors",
  "Help and Documentation",
];

function buildPageContext(
  knowledgeItems: KnowledgeItem[],
  pageUrl: string | null,
  projectUrl: string
): string {
  let context = "";
  const pages = knowledgeItems.filter((k) => k.type === "page");
  let matchedPage: KnowledgeItem | null = null;

  if (pageUrl) {
    matchedPage = pages.find((p) => p.url === pageUrl) || null;
    if (!matchedPage) {
      matchedPage =
        pages.find(
          (p) => p.url && pageUrl.startsWith(p.url.replace(/\/$/, ""))
        ) || null;
    }
  }

  if (!matchedPage) {
    matchedPage =
      pages.find((p) => p.url === projectUrl) ||
      pages.find(
        (p) => p.url && p.url.replace(/\/$/, "") === projectUrl.replace(/\/$/, "")
      ) ||
      pages[0] ||
      null;
  }

  if (matchedPage) {
    context += `\n--- Page: ${matchedPage.title || matchedPage.url || "Unknown"} ---\n`;
    context += `URL: ${matchedPage.url || "N/A"}\n`;

    if (matchedPage.content) {
      try {
        const parsed = JSON.parse(matchedPage.content);
        if (parsed.headings && parsed.headings.length > 0) {
          context += `Headings: ${parsed.headings.join(" | ")}\n`;
        }
        if (parsed.forms && parsed.forms.length > 0) {
          context += `Forms (${parsed.forms.length}):\n`;
          for (const form of parsed.forms) {
            context += `  - Action: ${form.action || "inline"}, Method: ${form.method || "get"}, Fields: ${form.fields.join(", ")}\n`;
          }
        }
        if (parsed.meta) {
          const desc = parsed.meta.description || parsed.meta["og:description"];
          if (desc) context += `Meta description: ${desc}\n`;
        }
        if (parsed.images && parsed.images.length > 0) {
          const missingAlt = parsed.images.filter(
            (img: { alt: string }) => !img.alt
          ).length;
          context += `Images: ${parsed.images.length} total, ${missingAlt} missing alt text\n`;
        }
      } catch {
        context += `Content: ${matchedPage.content.substring(0, 500)}\n`;
      }
    }
  }

  const relatedFeatures = knowledgeItems.filter(
    (k) =>
      ["feature", "navigation", "form", "cta"].includes(k.type) &&
      k.url &&
      matchedPage?.url &&
      k.url.startsWith(matchedPage.url.replace(/\/$/, ""))
  );

  if (relatedFeatures.length > 0) {
    context += `\nRelated features on this page:\n`;
    for (const f of relatedFeatures.slice(0, 10)) {
      context += `  - [${f.type}] ${f.title || "Untitled"}: ${f.content?.substring(0, 200) || "N/A"}\n`;
    }
  }

  return context;
}

function buildSiteOverview(knowledgeItems: KnowledgeItem[]): string {
  const pages = knowledgeItems.filter((k) => k.type === "page");
  const features = knowledgeItems.filter((k) => k.type === "feature");
  const navItems = knowledgeItems.filter((k) => k.type === "navigation");
  const forms = knowledgeItems.filter((k) => k.type === "form");
  const ctas = knowledgeItems.filter((k) => k.type === "cta");

  let overview = `Site structure: ${pages.length} pages, ${features.length} features, ${navItems.length} navigation items, ${forms.length} forms, ${ctas.length} CTAs\n`;

  overview += "\nPages:\n";
  for (const p of pages.slice(0, 25)) {
    let info = `  - ${p.title || "Untitled"} (${p.url || "no URL"})`;
    if (p.content) {
      try {
        const parsed = JSON.parse(p.content);
        const details: string[] = [];
        if (parsed.headings?.length) details.push(`${parsed.headings.length} headings`);
        if (parsed.forms?.length) details.push(`${parsed.forms.length} forms`);
        if (parsed.images?.length) details.push(`${parsed.images.length} images`);
        if (details.length > 0) info += ` [${details.join(", ")}]`;
      } catch {
        // skip
      }
    }
    overview += info + "\n";
  }

  if (features.length > 0) {
    overview += "\nKey features:\n";
    for (const f of features.slice(0, 15)) {
      overview += `  - ${f.title || "Untitled"}: ${f.content?.substring(0, 100) || "N/A"}\n`;
    }
  }

  return overview;
}

async function evaluateStepWithKnowledge(
  apiKey: string,
  provider: string,
  stepAction: string,
  stepExpectedOutcome: string,
  journeyName: string,
  journeyPersona: string,
  pageContext: string,
  siteOverview: string
): Promise<FindingFromAI[]> {
  const prompt = `You are an expert UX auditor performing a heuristic evaluation. You are analyzing a web application based on its crawled page structure (headings, forms, navigation, meta tags, images, features).

Journey: ${journeyName}
User persona: ${journeyPersona}
Step action: ${stepAction}
Expected outcome: ${stepExpectedOutcome}

${pageContext}

${siteOverview}

Evaluate this step against:
1. Nielsen's 10 Usability Heuristics: ${NIELSEN_HEURISTICS.join(", ")}
2. WCAG 2.2 AA accessibility guidelines (missing alt text, form labels, heading hierarchy, color contrast concerns)
3. Information architecture and navigation clarity
4. Form usability (field count, labels, error handling patterns)
5. Content quality (clear headings, scannable content, helpful CTAs)

Based on the page structure data above, identify REAL issues you can detect from this data. For example:
- Images missing alt text = accessibility issue
- Forms without clear labels = usability issue
- Too many headings / poor hierarchy = information architecture issue
- Missing meta description = SEO/discoverability issue
- No clear CTA for the expected action = UX issue
- Complex forms with too many fields = friction issue

Do NOT invent issues you cannot verify from the data. Be specific about what you see.

Return a JSON array of 0-5 findings. Each finding must have:
- "severity": one of "critical", "major", "minor", "cosmetic"
- "category": one of "functional", "ux", "accessibility", "performance", "visual"
- "title": short descriptive title (max 80 chars)
- "description": detailed description referencing specific page elements from the data
- "suggested_fix": actionable fix recommendation
- "heuristic": which Nielsen heuristic or WCAG guideline is violated

Return ONLY a valid JSON array, no other text.`;

  const response = await callLLM(apiKey, provider, prompt, {
    temperature: 0.3,
    maxTokens: 1200,
  });

  try {
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];
    const findings: FindingFromAI[] = JSON.parse(jsonMatch[0]);

    const validSeverities = ["critical", "major", "minor", "cosmetic"];
    const validCategories = ["functional", "ux", "accessibility", "performance", "visual"];

    return findings
      .filter(
        (f) =>
          f.title &&
          f.description &&
          validSeverities.includes(f.severity) &&
          validCategories.includes(f.category)
      )
      .slice(0, 5);
  } catch {
    return [];
  }
}

function extractUrlFromAction(action: string, projectUrl: string): string | null {
  const urlMatch = action.match(/https?:\/\/[^\s"']+/i);
  if (urlMatch) return urlMatch[0];

  const pathMatch = action.match(
    /(?:navigate|go|visit|open|click)\s+(?:to\s+)?(?:the\s+)?["']?\/([^"'\s]+)/i
  );
  if (pathMatch) {
    try {
      const url = new URL(`/${pathMatch[1]}`, projectUrl);
      return url.href;
    } catch {
      // skip
    }
  }

  const pageNames = [
    "home", "homepage", "landing", "pricing", "about", "contact",
    "login", "signin", "sign-in", "signup", "sign-up", "register",
    "dashboard", "settings", "profile", "account", "checkout", "cart",
    "blog", "docs", "help", "support", "faq",
  ];

  const lowerAction = action.toLowerCase();
  for (const name of pageNames) {
    if (lowerAction.includes(name)) {
      if (name === "home" || name === "homepage" || name === "landing") {
        return projectUrl;
      }
      try {
        const url = new URL(`/${name}`, projectUrl);
        return url.href;
      } catch {
        // skip
      }
    }
  }

  return null;
}

export async function runAudit(params: {
  projectId: string;
  provider: string;
  apiKey: string;
  supabase: any;
  journeyIds?: string[];
  onProgress?: (event: string, data: Record<string, unknown>) => void;
}): Promise<{
  auditId: string;
  score: number;
  findingsCount: number;
  summary: string;
}> {
  const { projectId, provider, apiKey, supabase, journeyIds, onProgress } = params;
  const send = onProgress || (() => {});

  // Fetch project
  const { data: project } = await supabase
    .from("projects")
    .select("id, url, name, product_summary")
    .eq("id", projectId)
    .single();

  if (!project) throw new Error("Project not found");
  if (!project.url) throw new Error("Project has no URL configured.");

  // Fetch knowledge items
  const { data: knowledgeItems } = await supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url, metadata")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (!knowledgeItems || knowledgeItems.length === 0) {
    throw new Error("No knowledge data found. Crawl your website first.");
  }

  // Fetch journeys
  let journeyQuery = supabase
    .from("journeys")
    .select("id, name, persona, priority")
    .eq("project_id", projectId)
    .order("created_at");

  if (journeyIds && journeyIds.length > 0) {
    journeyQuery = journeyQuery.in("id", journeyIds);
  }

  const { data: journeys } = await journeyQuery;

  if (!journeys || journeys.length === 0) {
    throw new Error("No user journeys found. Generate journeys first.");
  }

  // Create the audit record
  const { data: audit, error: auditError } = await supabase
    .from("audits")
    .insert({
      project_id: projectId,
      status: "running",
      started_at: new Date().toISOString(),
      config: {
        journey_count: journeys.length,
        journey_ids: journeys.map((j: any) => j.id),
        llm_provider: provider,
        knowledge_items_count: knowledgeItems.length,
      },
    })
    .select("id")
    .single();

  if (auditError || !audit) {
    throw new Error("Failed to create audit record.");
  }

  try {
    send("progress", { message: "Starting audit...", phase: "init" });

    const allFindings: Array<{
      audit_id: string;
      journey_id: string;
      step_index: number;
      severity: string;
      category: string;
      title: string;
      description: string;
      page_url: string | null;
      screenshot_url: string | null;
      suggested_fix: string;
      heuristic: string;
    }> = [];

    const siteOverview = buildSiteOverview(knowledgeItems as KnowledgeItem[]);

    const priorityOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
    const cappedJourneys = [...journeys]
      .sort((a: any, b: any) => (priorityOrder[a.priority] ?? 2) - (priorityOrder[b.priority] ?? 2))
      .slice(0, 2);

    send("progress", {
      message: `Analyzing ${cappedJourneys.length} of ${journeys.length} journeys...`,
      phase: "journeys",
      total: cappedJourneys.length,
    });

    for (let ji = 0; ji < cappedJourneys.length; ji++) {
      const journey = cappedJourneys[ji];

      send("progress", {
        message: `Analyzing journey: ${journey.name}...`,
        phase: "journey",
        journeyIndex: ji + 1,
        journeyTotal: cappedJourneys.length,
        journeyName: journey.name,
      });

      const { data: steps } = await supabase
        .from("journey_steps")
        .select("id, step_order, action, expected_outcome")
        .eq("journey_id", journey.id)
        .order("step_order");

      if (!steps || steps.length === 0) {
        send("progress", {
          message: `No steps found for journey: ${journey.name}, skipping...`,
          phase: "journey_skip",
        });
        continue;
      }

      for (let si = 0; si < steps.length; si++) {
        const step = steps[si];

        send("progress", {
          message: `Evaluating step ${si + 1}/${steps.length}: ${step.action.substring(0, 60)}...`,
          phase: "step",
          journeyName: journey.name,
          stepIndex: si + 1,
          stepTotal: steps.length,
          stepAction: step.action,
        });

        const urlFromAction = extractUrlFromAction(step.action, project.url);
        const pageContext = buildPageContext(
          knowledgeItems as KnowledgeItem[],
          urlFromAction,
          project.url
        );

        const stepFindings = await evaluateStepWithKnowledge(
          apiKey,
          provider,
          step.action,
          step.expected_outcome || "",
          journey.name,
          journey.persona || "General user",
          pageContext,
          siteOverview
        );

        if (stepFindings.length > 0) {
          send("progress", {
            message: `Found ${stepFindings.length} issue${stepFindings.length !== 1 ? "s" : ""}`,
            phase: "findings",
            count: stepFindings.length,
          });
        }

        for (const finding of stepFindings) {
          allFindings.push({
            audit_id: audit.id,
            journey_id: journey.id,
            step_index: step.step_order,
            severity: finding.severity,
            category: finding.category,
            title: finding.title,
            description: finding.description,
            page_url: urlFromAction || project.url,
            screenshot_url: null,
            suggested_fix: finding.suggested_fix,
            heuristic: finding.heuristic,
          });
        }
      }
    }

    send("progress", { message: "Generating summary...", phase: "summary" });

    if (allFindings.length > 0) {
      const { error: findingsError } = await supabase
        .from("findings")
        .insert(allFindings);

      if (findingsError) {
        throw new Error("Failed to save findings: " + findingsError.message);
      }
    }

    // Calculate score
    const counts: Record<string, number> = { critical: 0, major: 0, minor: 0, cosmetic: 0 };
    for (const f of allFindings) {
      counts[f.severity] = (counts[f.severity] || 0) + 1;
    }
    const criticalPenalty = Math.min(counts.critical * 8, 40);
    const majorPenalty = Math.min(counts.major * 3, 25);
    const minorPenalty = Math.min(counts.minor * 1, 15);
    const cosmeticPenalty = Math.min(counts.cosmetic * 0.5, 5);
    let score = Math.round(100 - criticalPenalty - majorPenalty - minorPenalty - cosmeticPenalty);
    score = Math.max(5, Math.min(100, score));

    const severityCounts: Record<string, number> = {};
    for (const f of allFindings) {
      severityCounts[f.severity] = (severityCounts[f.severity] || 0) + 1;
    }

    const journeysWithFindings = cappedJourneys.filter((j: any) =>
      allFindings.some((f) => f.journey_id === j.id)
    ).length;

    const summary = `Audit completed using knowledge-based AI analysis. Found ${allFindings.length} issues across ${journeysWithFindings} of ${journeys.length} journeys. ${severityCounts.critical || 0} critical, ${severityCounts.major || 0} major, ${severityCounts.minor || 0} minor, ${severityCounts.cosmetic || 0} cosmetic.`;

    await supabase
      .from("audits")
      .update({
        status: "completed",
        score,
        summary,
        completed_at: new Date().toISOString(),
      })
      .eq("id", audit.id);

    console.log(
      `[scrutiny] audit completed id=${audit.id} score=${score} findings=${allFindings.length}`
    );

    return { auditId: audit.id, score, findingsCount: allFindings.length, summary };
  } catch (err) {
    await supabase
      .from("audits")
      .update({
        status: "failed",
        summary:
          err instanceof Error
            ? err.message
            : "Audit failed unexpectedly.",
        completed_at: new Date().toISOString(),
      })
      .eq("id", audit.id);

    throw err;
  }
}
