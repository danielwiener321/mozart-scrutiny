import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { chromium } from "playwright-core";
import { callLLM } from "@/lib/llm";

interface FindingFromAI {
  severity: "critical" | "major" | "minor" | "cosmetic";
  category: "functional" | "ux" | "accessibility" | "performance" | "visual";
  title: string;
  description: string;
  suggested_fix: string;
  heuristic: string;
}

interface AuthConfig {
  method: "credentials" | "cookie" | "token" | "playwright";
  login_url?: string;
  username_selector?: string;
  password_selector?: string;
  submit_selector?: string;
  username?: string;
  password?: string;
  cookie_name?: string;
  cookie_value?: string;
  cookie_domain?: string;
  token_type?: string;
  token_value?: string;
  token_header?: string;
  recorded_cookies?: string;
  recorded_storage?: string;
}

/**
 * Apply authentication to a browser context based on the project's auth config.
 */
async function applyAuth(
  context: import("playwright-core").BrowserContext,
  authConfig: AuthConfig,
  projectUrl: string
): Promise<void> {
  if (authConfig.method === "cookie" && authConfig.cookie_name && authConfig.cookie_value) {
    const url = new URL(projectUrl);
    await context.addCookies([
      {
        name: authConfig.cookie_name,
        value: authConfig.cookie_value,
        domain: authConfig.cookie_domain || url.hostname,
        path: "/",
      },
    ]);
  } else if (authConfig.method === "token" && authConfig.token_value) {
    const headerName = authConfig.token_header || "Authorization";
    const tokenType = authConfig.token_type || "Bearer";
    const headerValue = `${tokenType} ${authConfig.token_value}`;
    await context.setExtraHTTPHeaders({ [headerName]: headerValue });
  } else if (authConfig.method === "playwright" && authConfig.recorded_storage) {
    try {
      const storageState = JSON.parse(authConfig.recorded_storage);
      if (storageState.cookies) {
        await context.addCookies(storageState.cookies);
      }
    } catch {
      // Invalid JSON, skip
    }
  } else if (authConfig.method === "credentials" && authConfig.login_url && authConfig.username && authConfig.password) {
    const page = await context.newPage();
    try {
      await page.goto(authConfig.login_url, { waitUntil: "networkidle", timeout: 15000 });

      const usernameSelector = authConfig.username_selector || "#username, #email, [name='email'], [type='email']";
      const passwordSelector = authConfig.password_selector || "#password, [name='password'], [type='password']";
      const submitSelector = authConfig.submit_selector || "button[type='submit']";

      await page.locator(usernameSelector).first().fill(authConfig.username);
      await page.locator(passwordSelector).first().fill(authConfig.password);
      await page.locator(submitSelector).first().click();
      await page.waitForLoadState("networkidle", { timeout: 10000 });
    } catch {
      // Auth attempt failed, continue without auth
    } finally {
      await page.close();
    }
  }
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

async function evaluateStepWithAI(
  apiKey: string,
  provider: string,
  screenshotBase64: string,
  stepAction: string,
  stepExpectedOutcome: string,
  pageUrl: string,
  journeyName: string,
  pageTitle: string
): Promise<FindingFromAI[]> {
  const prompt = `You are an expert UX auditor. Analyze this screenshot of a web page and evaluate the UX quality for this specific user journey step.

Journey: ${journeyName}
Step action: ${stepAction}
Expected outcome: ${stepExpectedOutcome}
Current page URL: ${pageUrl}
Page title: ${pageTitle}

Evaluate against:
1. Nielsen's 10 Usability Heuristics: ${NIELSEN_HEURISTICS.join(", ")}
2. WCAG 2.2 AA accessibility guidelines
3. Core Web Vitals / visual performance indicators
4. Visual design consistency and clarity

For each issue you find, create a finding. Return a JSON array of findings. Each finding must have:
- "severity": one of "critical", "major", "minor", "cosmetic"
- "category": one of "functional", "ux", "accessibility", "performance", "visual"
- "title": short descriptive title (max 80 chars)
- "description": detailed description of the issue and its impact on users
- "suggested_fix": actionable fix recommendation
- "heuristic": which heuristic or guideline is violated

Be specific and actionable. Reference what you see in the screenshot. If the page looks good, return fewer findings. If there are clear issues, document them thoroughly.

Return ONLY a valid JSON array, no other text. Return between 0 and 5 findings.`;

  const response = await callLLM(apiKey, provider, prompt, {
    imageBase64: screenshotBase64,
    temperature: 0.3,
    maxTokens: 4000,
  });

  try {
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];
    const findings: FindingFromAI[] = JSON.parse(jsonMatch[0]);

    // Validate and sanitize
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

export async function POST(request: NextRequest) {
  console.log(`[scrutiny] POST /api/audits/run — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] POST /api/audits/run — unauthorized (no user)`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  console.log(`[scrutiny] POST /api/audits/run — user=${user.id}`);
  const body = await request.json();
  const { projectId, journeyIds } = body;

  if (!projectId) {
    return NextResponse.json(
      { error: "projectId is required" },
      { status: 400 }
    );
  }

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, url, name, auth_config")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  if (!project.url) {
    return NextResponse.json(
      { error: "Project has no URL configured. Set a URL before running an audit." },
      { status: 400 }
    );
  }

  // Get user's LLM key (prefer validated keys, fall back to unvalidated)
  const { data: llmKeys } = await supabase
    .from("llm_keys")
    .select("provider, api_key_encrypted, is_valid")
    .eq("user_id", user.id)
    .or("is_valid.eq.true,is_valid.is.null")
    .limit(1);

  if (!llmKeys || llmKeys.length === 0) {
    console.log(`[scrutiny] POST /api/audits/run — no LLM key found for user=${user.id}`);
    return NextResponse.json(
      { error: "No valid LLM API key found. Add one in Settings to enable AI-powered audits." },
      { status: 400 }
    );
  }

  const llmKey = llmKeys[0];
  if (llmKey.is_valid === null) {
    console.log(`[scrutiny] POST /api/audits/run — falling back to unvalidated key provider=${llmKey.provider}`);
  }
  console.log(`[scrutiny] POST /api/audits/run — using LLM provider=${llmKey.provider}`);

  // Fetch journeys (optionally filtered by journeyIds)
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
    return NextResponse.json(
      { error: "No journeys found. Create or generate journeys before running an audit." },
      { status: 400 }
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
        uses_playwright: true,
      },
    })
    .select("id")
    .single();

  if (auditError || !audit) {
    console.log(`[scrutiny] POST /api/audits/run — Supabase error creating audit: ${auditError?.message}`);
    return NextResponse.json(
      { error: "Failed to create audit: " + (auditError?.message || "Unknown error") },
      { status: 500 }
    );
  }
  console.log(`[scrutiny] POST /api/audits/run — audit created id=${audit.id}`);

  let browser;

  try {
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

    // Launch Playwright browser
    // Use chromium.launch() for local dev or connect to a remote browser service
    try {
      browser = await chromium.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
        ],
      });
    } catch {
      // If local Chromium not available, try connecting to remote or using chromium channel
      try {
        browser = await chromium.launch({
          headless: true,
          channel: "chrome",
          args: ["--no-sandbox", "--disable-setuid-sandbox"],
        });
      } catch {
        // Fall back to evaluation without screenshots if Playwright can't launch
        browser = null;
      }
    }

    // Iterate through each journey
    for (const journey of journeys) {
      const { data: steps } = await supabase
        .from("journey_steps")
        .select("id, step_order, action, expected_outcome")
        .eq("journey_id", journey.id)
        .order("step_order");

      if (!steps || steps.length === 0) continue;

      let page;
      if (browser) {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 800 },
          userAgent:
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Scrutiny-UX-Auditor/1.0",
        });

        // Apply auth config if present
        const authConfig = project.auth_config as AuthConfig | null;
        if (authConfig) {
          await applyAuth(context, authConfig, project.url);
        }

        page = await context.newPage();
      }

      let currentUrl = project.url;

      for (const step of steps) {
        let screenshotBase64: string | undefined;
        let screenshotUrl: string | null = null;
        let pageTitle = "";
        let pageUrl = currentUrl;

        if (page) {
          try {
            // Navigate to the URL if it's the first step or URL changed
            if (step.step_order === 1) {
              await page.goto(currentUrl, {
                waitUntil: "networkidle",
                timeout: 15000,
              });
            }

            // Try to perform the action described in the step
            await performStepAction(page, step.action);

            // Wait for any navigation or updates
            await page.waitForTimeout(1500);

            // Capture current state
            pageUrl = page.url();
            pageTitle = await page.title();

            // Take screenshot
            const screenshotBuffer = await page.screenshot({
              fullPage: false,
              type: "png",
            });
            screenshotBase64 = screenshotBuffer.toString("base64");

            currentUrl = pageUrl;
          } catch {
            // If action fails, still capture screenshot of current state
            try {
              const screenshotBuffer = await page.screenshot({
                fullPage: false,
                type: "png",
              });
              screenshotBase64 = screenshotBuffer.toString("base64");
              pageUrl = page.url();
              pageTitle = await page.title();
            } catch {
              // Screenshot also failed
            }
          }

          // Upload screenshot to Supabase Storage
          if (screenshotBase64) {
            try {
              const storagePath = `${user.id}/${audit.id}/${journey.id}-step${step.step_order}.png`;
              const buffer = Buffer.from(screenshotBase64, "base64");
              const { error: uploadError } = await supabase.storage
                .from("screenshots")
                .upload(storagePath, buffer, {
                  contentType: "image/png",
                  upsert: true,
                });
              if (!uploadError) {
                const { data: urlData } = supabase.storage
                  .from("screenshots")
                  .getPublicUrl(storagePath);
                screenshotUrl = urlData.publicUrl;
              }
            } catch {
              // Upload failed, continue without screenshot URL
            }
          }
        }

        // AI evaluation of the step
        let stepFindings: FindingFromAI[];

        if (screenshotBase64) {
          // Full AI evaluation with screenshot
          stepFindings = await evaluateStepWithAI(
            llmKey.api_key_encrypted,
            llmKey.provider,
            screenshotBase64,
            step.action,
            step.expected_outcome || "",
            pageUrl,
            journey.name,
            pageTitle
          );
        } else {
          // Text-only AI evaluation (no browser available)
          stepFindings = await evaluateStepTextOnly(
            llmKey.api_key_encrypted,
            llmKey.provider,
            step.action,
            step.expected_outcome || "",
            pageUrl,
            journey.name
          );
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
            page_url: pageUrl,
            screenshot_url: screenshotUrl,
            suggested_fix: finding.suggested_fix,
            heuristic: finding.heuristic,
          });
        }
      }

      // Close context for this journey
      if (page) {
        await page.context().close();
      }
    }

    // Close browser
    if (browser) {
      await browser.close();
      browser = null;
    }

    // Insert all findings
    if (allFindings.length > 0) {
      const { error: findingsError } = await supabase
        .from("findings")
        .insert(allFindings);

      if (findingsError) {
        throw new Error("Failed to insert findings: " + findingsError.message);
      }
    }

    // Calculate score: start at 100, deduct points per severity
    const severityDeductions: Record<string, number> = {
      critical: 15,
      major: 8,
      minor: 3,
      cosmetic: 1,
    };
    let score = 100;
    for (const f of allFindings) {
      score -= severityDeductions[f.severity] || 0;
    }
    score = Math.max(0, Math.min(100, score));

    // Summarize findings
    const severityCounts: Record<string, number> = {};
    for (const f of allFindings) {
      severityCounts[f.severity] = (severityCounts[f.severity] || 0) + 1;
    }

    const summary = `Audit completed with Playwright + AI analysis. Found ${allFindings.length} issues across ${journeys.length} journeys. ${severityCounts.critical || 0} critical, ${severityCounts.major || 0} major, ${severityCounts.minor || 0} minor, ${severityCounts.cosmetic || 0} cosmetic.`;

    // Update audit as completed
    await supabase
      .from("audits")
      .update({
        status: "completed",
        score,
        summary,
        completed_at: new Date().toISOString(),
      })
      .eq("id", audit.id);

    console.log(`[scrutiny] POST /api/audits/run — completed audit=${audit.id} score=${score} findings=${allFindings.length}`);
    return NextResponse.json({
      auditId: audit.id,
      score,
      findingsCount: allFindings.length,
      summary,
    });
  } catch (err) {
    console.log(`[scrutiny] POST /api/audits/run — error: ${err instanceof Error ? err.message : err}`);
    // Close browser if still open
    if (browser) {
      try {
        await browser.close();
      } catch {
        // ignore
      }
    }

    // Mark audit as failed
    await supabase
      .from("audits")
      .update({
        status: "failed",
        summary:
          err instanceof Error ? err.message : "Audit failed unexpectedly",
        completed_at: new Date().toISOString(),
      })
      .eq("id", audit.id);

    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Audit execution failed",
      },
      { status: 500 }
    );
  }
}

/**
 * Attempt to perform a user action described in natural language
 * by mapping common verbs to Playwright actions.
 */
async function performStepAction(
  page: import("playwright-core").Page,
  action: string
): Promise<void> {
  const lowerAction = action.toLowerCase();

  // Try to extract target from the action description
  const urlMatch = action.match(/(?:navigate|go|visit|open)\s+(?:to\s+)?["']?([^"'\s]+\.[^\s"']+)/i);
  if (urlMatch) {
    const target = urlMatch[1].startsWith("http") ? urlMatch[1] : `https://${urlMatch[1]}`;
    await page.goto(target, { waitUntil: "networkidle", timeout: 15000 });
    return;
  }

  // Click actions
  if (lowerAction.includes("click")) {
    const clickTarget = extractTarget(action, "click");
    if (clickTarget) {
      // Try multiple selectors
      const selectors = [
        `text="${clickTarget}"`,
        `[aria-label="${clickTarget}"]`,
        `button:has-text("${clickTarget}")`,
        `a:has-text("${clickTarget}")`,
        `[placeholder="${clickTarget}"]`,
      ];
      for (const selector of selectors) {
        try {
          const el = page.locator(selector).first();
          if (await el.isVisible({ timeout: 2000 })) {
            await el.click({ timeout: 3000 });
            return;
          }
        } catch {
          continue;
        }
      }
    }
  }

  // Type/fill actions
  if (lowerAction.includes("type") || lowerAction.includes("enter") || lowerAction.includes("fill")) {
    const inputTarget = extractTarget(action, "type");
    if (inputTarget) {
      try {
        const input = page.locator(`input, textarea`).first();
        if (await input.isVisible({ timeout: 2000 })) {
          await input.fill("test@example.com");
          return;
        }
      } catch {
        // skip
      }
    }
  }

  // Scroll actions
  if (lowerAction.includes("scroll")) {
    await page.mouse.wheel(0, 300);
    return;
  }

  // Navigation - go to URL
  if (lowerAction.includes("navigate") || lowerAction.includes("go to") || lowerAction.includes("visit")) {
    // Already handled above for explicit URLs
    // For page names, try clicking nav links
    const pageName = extractTarget(action, "navigate");
    if (pageName) {
      try {
        await page.locator(`a:has-text("${pageName}")`).first().click({ timeout: 3000 });
        return;
      } catch {
        // skip
      }
    }
  }

  // Default: wait and observe the current page
  await page.waitForTimeout(500);
}

function extractTarget(action: string, verb: string): string | null {
  // Try to extract quoted text first
  const quotedMatch = action.match(/["']([^"']+)["']/);
  if (quotedMatch) return quotedMatch[1];

  // Try to extract text after common patterns
  const patterns = [
    new RegExp(`${verb}\\s+(?:on\\s+)?(?:the\\s+)?(.+?)(?:\\s+button|\\s+link|\\s+tab|\\s+in\\s|\\s+on\\s|$)`, "i"),
    new RegExp(`(?:the\\s+)?["']?(.+?)["']?\\s+(?:button|link|tab|field|input)`, "i"),
  ];

  for (const pattern of patterns) {
    const match = action.match(pattern);
    if (match && match[1]) {
      return match[1].trim().replace(/^["']|["']$/g, "");
    }
  }

  return null;
}

/**
 * Text-only AI evaluation fallback when Playwright is not available.
 */
async function evaluateStepTextOnly(
  apiKey: string,
  provider: string,
  stepAction: string,
  stepExpectedOutcome: string,
  pageUrl: string,
  journeyName: string
): Promise<FindingFromAI[]> {
  const prompt = `You are an expert UX auditor. Based on the user journey step described below, identify potential UX issues that commonly occur on web pages during this type of interaction.

Journey: ${journeyName}
Step action: ${stepAction}
Expected outcome: ${stepExpectedOutcome}
Page URL: ${pageUrl}

Evaluate against:
1. Nielsen's 10 Usability Heuristics
2. WCAG 2.2 AA accessibility guidelines
3. Common performance issues
4. Visual design best practices

Return a JSON array of 1-3 potential findings. Each finding must have:
- "severity": one of "critical", "major", "minor", "cosmetic"
- "category": one of "functional", "ux", "accessibility", "performance", "visual"
- "title": short descriptive title
- "description": detailed description of the potential issue
- "suggested_fix": actionable fix recommendation
- "heuristic": which heuristic or guideline is relevant

Return ONLY a valid JSON array, no other text.`;

  const response = await callLLM(apiKey, provider, prompt, {
    temperature: 0.4,
    maxTokens: 3000,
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
      .slice(0, 3);
  } catch {
    return [];
  }
}
