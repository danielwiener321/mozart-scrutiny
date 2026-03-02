import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLM } from "@/lib/llm";

// Vercel Hobby allows up to 60s — audits with multiple LLM calls need this
export const maxDuration = 60;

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

/**
 * Build a rich context string from knowledge items for a specific page URL.
 * Includes page content (headings, forms, meta, images) and related features.
 */
function buildPageContext(
  knowledgeItems: KnowledgeItem[],
  pageUrl: string | null,
  projectUrl: string
): string {
  let context = "";

  // Find the best matching page
  const pages = knowledgeItems.filter((k) => k.type === "page");
  let matchedPage: KnowledgeItem | null = null;

  if (pageUrl) {
    // Exact match first
    matchedPage = pages.find((p) => p.url === pageUrl) || null;
    // Then prefix match
    if (!matchedPage) {
      matchedPage =
        pages.find(
          (p) => p.url && pageUrl.startsWith(p.url.replace(/\/$/, ""))
        ) || null;
    }
  }

  // Fall back to the project root page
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

  // Add related features, nav items, forms, CTAs for this URL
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

/**
 * Build an overview of the entire site's structure from knowledge items.
 */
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

/**
 * Evaluate a journey step using crawled knowledge + LLM (no browser needed).
 */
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
    maxTokens: 1200, // 5 findings × ~200 tokens each is plenty
  });

  try {
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];
    const findings: FindingFromAI[] = JSON.parse(jsonMatch[0]);

    const validSeverities = ["critical", "major", "minor", "cosmetic"];
    const validCategories = [
      "functional",
      "ux",
      "accessibility",
      "performance",
      "visual",
    ];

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

export async function POST(request: NextRequest) {
  console.log(`[scrutiny] POST /api/audits/run — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] POST /api/audits/run — unauthorized (no user)`);
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  console.log(`[scrutiny] POST /api/audits/run — user=${user.id}`);
  const body = await request.json();
  const { projectId, journeyIds } = body;

  if (!projectId) {
    return new Response(
      JSON.stringify({ error: "projectId is required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, url, name, product_summary")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return new Response(
      JSON.stringify({ error: "Project not found" }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!project.url) {
    return new Response(
      JSON.stringify({ error: "Project has no URL configured. Set a URL in project settings before running an audit." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Get user's LLM key
  const { data: llmKeys } = await supabase
    .from("llm_keys")
    .select("provider, api_key_encrypted, is_valid")
    .eq("user_id", user.id)
    .or("is_valid.eq.true,is_valid.is.null")
    .limit(1);

  if (!llmKeys || llmKeys.length === 0) {
    return new Response(
      JSON.stringify({ error: "No LLM API key found. Add your OpenAI, Anthropic, or Google API key in Settings to run audits." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const llmKey = llmKeys[0];

  // Fetch knowledge items
  const { data: knowledgeItems } = await supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url, metadata")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (!knowledgeItems || knowledgeItems.length === 0) {
    return new Response(
      JSON.stringify({ error: "No knowledge data found. Crawl your website first to build the knowledge graph, then run the audit." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Fetch journeys
  let journeyQuery = supabase
    .from("journeys")
    .select("id, name, persona, priority")
    .eq("project_id", projectId)
    .order("created_at");

  if (journeyIds && Array.isArray(journeyIds) && journeyIds.length > 0) {
    journeyQuery = journeyQuery.in("id", journeyIds);
  }

  const { data: journeys } = await journeyQuery;

  if (!journeys || journeys.length === 0) {
    return new Response(
      JSON.stringify({ error: "No user journeys found. Generate journeys from the project overview first, then run the audit." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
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
        journey_ids: journeys.map((j) => j.id),
        triggered_by: user.id,
        llm_provider: llmKey.provider,
        knowledge_items_count: knowledgeItems.length,
      },
    })
    .select("id")
    .single();

  if (auditError || !audit) {
    return new Response(
      JSON.stringify({ error: "Failed to create audit record. Please try again or check your connection." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  console.log(`[scrutiny] POST /api/audits/run — audit created id=${audit.id}, streaming response`);

  // Stream progress back to the client via SSE
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      function send(event: string, data: Record<string, unknown>) {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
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

        // Cap journeys per run to avoid Vercel timeout
        const priorityOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
        const cappedJourneys = [...journeys]
          .sort((a, b) => (priorityOrder[a.priority] ?? 2) - (priorityOrder[b.priority] ?? 2))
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
              llmKey.api_key_encrypted,
              llmKey.provider,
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

        // Insert all findings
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

        const journeysWithFindings = cappedJourneys.filter((j) =>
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
          `[scrutiny] POST /api/audits/run — completed audit=${audit.id} score=${score} findings=${allFindings.length}`
        );

        send("complete", {
          message: "Audit complete!",
          auditId: audit.id,
          score,
          findingsCount: allFindings.length,
          summary,
        });
      } catch (err) {
        console.log(
          `[scrutiny] POST /api/audits/run — error: ${err instanceof Error ? err.message : err}`
        );

        await supabase
          .from("audits")
          .update({
            status: "failed",
            summary:
              err instanceof Error
                ? err.message
                : "Audit failed unexpectedly. Please check your API key and try again.",
            completed_at: new Date().toISOString(),
          })
          .eq("id", audit.id);

        send("error", {
          message: err instanceof Error
            ? err.message
            : "Audit failed unexpectedly. Please check your API key and try again.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

/**
 * Try to extract a URL from the step action text.
 * Looks for explicit URLs or page names that can be matched to the project URL.
 */
function extractUrlFromAction(
  action: string,
  projectUrl: string
): string | null {
  // Check for explicit URLs
  const urlMatch = action.match(
    /https?:\/\/[^\s"']+/i
  );
  if (urlMatch) return urlMatch[0];

  // Check for path references like "/pricing", "/about"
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

  // Check for page name references
  const pageNames = [
    "home",
    "homepage",
    "landing",
    "pricing",
    "about",
    "contact",
    "login",
    "signin",
    "sign-in",
    "signup",
    "sign-up",
    "register",
    "dashboard",
    "settings",
    "profile",
    "account",
    "checkout",
    "cart",
    "blog",
    "docs",
    "help",
    "support",
    "faq",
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
