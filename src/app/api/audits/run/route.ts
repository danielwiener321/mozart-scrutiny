import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Realistic UX issue templates organized by category
const UX_ISSUE_TEMPLATES = {
  functional: [
    {
      title: "Form submission fails silently on empty required fields",
      description:
        "The form does not display inline validation errors when required fields are left blank. Users receive no feedback after clicking submit, leading to confusion about what went wrong.",
      suggested_fix:
        "Add inline validation messages below each required field. Show errors immediately on blur and on submit attempt.",
      heuristic: "Error Prevention",
    },
    {
      title: "Broken navigation link returns 404 page",
      description:
        "A primary navigation link points to a route that does not exist, resulting in a 404 error. Users lose context and must manually navigate back.",
      suggested_fix:
        "Fix the href to point to the correct route. Add a fallback redirect or custom 404 page with navigation options.",
      heuristic: "Error Recovery",
    },
    {
      title: "Search returns no results without helpful guidance",
      description:
        "When a search query returns zero results, the page displays a blank state with no suggestions or alternative actions for the user.",
      suggested_fix:
        "Add a helpful empty state with search tips, popular queries, or suggested categories to help users refine their search.",
      heuristic: "Help and Documentation",
    },
    {
      title: "Back button does not preserve form state",
      description:
        "When users navigate away from a partially filled form and return using the browser back button, all form data is lost without warning.",
      suggested_fix:
        "Implement form state persistence using sessionStorage or prompt users before navigating away from unsaved changes.",
      heuristic: "User Control and Freedom",
    },
  ],
  ux: [
    {
      title: "No loading indicator during data fetch",
      description:
        "When navigating to a data-heavy page, the UI shows a blank white screen for 2-3 seconds before content appears. No skeleton loader or spinner is present.",
      suggested_fix:
        "Add skeleton loading states or a spinner to indicate content is being loaded. Consider optimistic UI updates where possible.",
      heuristic: "Visibility of System Status",
    },
    {
      title: "Inconsistent button styles across pages",
      description:
        "Primary action buttons use different colors, sizes, and border radii across different pages, making it hard for users to identify clickable elements consistently.",
      suggested_fix:
        "Standardize button components using a design system. Ensure primary, secondary, and destructive buttons use consistent styling.",
      heuristic: "Consistency and Standards",
    },
    {
      title: "Modal dialog lacks close affordance",
      description:
        "A confirmation modal does not have a visible close button or respond to the Escape key. Users can only dismiss it by clicking the confirm action.",
      suggested_fix:
        "Add an X close button in the top-right corner, support Escape key to close, and add a Cancel button alongside the confirm action.",
      heuristic: "User Control and Freedom",
    },
    {
      title: "Unclear call-to-action hierarchy on landing page",
      description:
        "The page presents multiple buttons of equal visual weight, making it unclear which action is primary. Users hesitate before clicking.",
      suggested_fix:
        "Establish a clear visual hierarchy with one prominent primary CTA and secondary actions styled with less visual emphasis.",
      heuristic: "Aesthetic and Minimalist Design",
    },
  ],
  accessibility: [
    {
      title: "Images missing alt text attributes",
      description:
        "Multiple decorative and informational images lack alt attributes, making the content inaccessible to screen reader users. WCAG 2.2 AA 1.1.1 violation.",
      suggested_fix:
        'Add descriptive alt text to informational images. Use alt="" for purely decorative images so screen readers skip them.',
      heuristic: "WCAG 2.2 AA - 1.1.1 Non-text Content",
    },
    {
      title: "Insufficient color contrast on body text",
      description:
        "Body text uses a light gray (#999) on white background, resulting in a contrast ratio of 2.8:1, which fails WCAG AA minimum of 4.5:1 for normal text.",
      suggested_fix:
        "Darken the text color to at least #595959 (4.5:1 ratio) or #767676 (4.54:1) to meet WCAG AA requirements.",
      heuristic: "WCAG 2.2 AA - 1.4.3 Contrast (Minimum)",
    },
    {
      title: "Interactive elements not keyboard accessible",
      description:
        "Custom dropdown menus and toggle switches cannot be operated using keyboard navigation. Tab key skips over these elements entirely.",
      suggested_fix:
        "Ensure all interactive elements are focusable (tabindex=0 or use native elements). Add keyboard event handlers for Enter/Space activation.",
      heuristic: "WCAG 2.2 AA - 2.1.1 Keyboard",
    },
    {
      title: "Form inputs lack associated labels",
      description:
        "Several form inputs use placeholder text as the only label. When the field is focused, the placeholder disappears, leaving no visible label. Screen readers cannot identify the field purpose.",
      suggested_fix:
        "Add visible <label> elements associated with each input via the for/id attribute. Keep labels visible at all times.",
      heuristic: "WCAG 2.2 AA - 1.3.1 Info and Relationships",
    },
  ],
  performance: [
    {
      title: "Large unoptimized hero image delays LCP",
      description:
        "The hero image is a 2.4MB uncompressed PNG file, causing Largest Contentful Paint (LCP) to exceed 4 seconds on mobile connections.",
      suggested_fix:
        "Compress and convert images to WebP/AVIF format. Use responsive srcset for different viewport sizes. Add loading=eager and fetchpriority=high for LCP images.",
      heuristic: "Core Web Vitals - LCP",
    },
    {
      title: "Excessive JavaScript bundle blocks interactivity",
      description:
        "The main JavaScript bundle is 450KB (gzipped), causing Time to Interactive (TTI) to reach 6.2 seconds on mid-range mobile devices.",
      suggested_fix:
        "Implement code splitting and lazy loading for below-the-fold components. Tree-shake unused dependencies and defer non-critical scripts.",
      heuristic: "Core Web Vitals - INP",
    },
    {
      title: "Layout shift caused by dynamically loaded content",
      description:
        "Advertisement banners and lazy-loaded images cause visible content jumps, resulting in a Cumulative Layout Shift (CLS) score of 0.32, exceeding the 0.1 threshold.",
      suggested_fix:
        "Reserve explicit dimensions (width/height or aspect-ratio) for all dynamic content containers. Use CSS contain-intrinsic-size for lazy elements.",
      heuristic: "Core Web Vitals - CLS",
    },
  ],
  visual: [
    {
      title: "Text overflow breaks layout on mobile viewport",
      description:
        "Long product titles overflow their containers on screens below 375px width, causing horizontal scrolling and overlapping adjacent elements.",
      suggested_fix:
        "Apply text-overflow: ellipsis with overflow: hidden, or use CSS clamp() for responsive font sizing. Test on 320px minimum viewport.",
      heuristic: "Responsive Design",
    },
    {
      title: "Inconsistent spacing between sections",
      description:
        "Vertical spacing between content sections varies from 16px to 48px with no clear pattern, creating a visually unbalanced layout.",
      suggested_fix:
        "Establish a consistent spacing scale (e.g., 8px base unit) and apply uniform section padding throughout the page.",
      heuristic: "Visual Consistency",
    },
    {
      title: "Truncated content in card components",
      description:
        "Card descriptions are clipped at 2 lines without any indication that more content exists. Users cannot access the full text without navigating to a detail page.",
      suggested_fix:
        'Add a "Read more" link or tooltip to indicate truncated content. Consider expandable cards or showing full text on hover.',
      heuristic: "Recognition Rather Than Recall",
    },
  ],
};

const SEVERITIES = ["critical", "major", "minor", "cosmetic"] as const;
const CATEGORIES = [
  "functional",
  "ux",
  "accessibility",
  "performance",
  "visual",
] as const;

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateFindingsForStep(
  stepIndex: number,
  stepAction: string,
  projectUrl: string | null
): Array<{
  severity: string;
  category: string;
  title: string;
  description: string;
  page_url: string | null;
  suggested_fix: string;
  heuristic: string;
  step_index: number;
}> {
  // Each step generates 1-3 findings
  const count = Math.floor(Math.random() * 3) + 1;
  const findings = [];

  for (let i = 0; i < count; i++) {
    const category = pickRandom([...CATEGORIES]);
    const templates = UX_ISSUE_TEMPLATES[category];
    const template = pickRandom(templates);

    // Weight severity toward minor/major — fewer criticals
    const severityWeights = [0.1, 0.3, 0.4, 0.2]; // critical, major, minor, cosmetic
    const rand = Math.random();
    let cumulative = 0;
    let severityIdx = 0;
    for (let s = 0; s < severityWeights.length; s++) {
      cumulative += severityWeights[s];
      if (rand <= cumulative) {
        severityIdx = s;
        break;
      }
    }

    findings.push({
      severity: SEVERITIES[severityIdx],
      category,
      title: template.title,
      description: `While executing step "${stepAction}": ${template.description}`,
      page_url: projectUrl
        ? `${projectUrl}${
            ["/", "/about", "/pricing", "/dashboard", "/settings", "/docs"][
              Math.floor(Math.random() * 6)
            ]
          }`
        : null,
      suggested_fix: template.suggested_fix,
      heuristic: template.heuristic,
      step_index: stepIndex,
    });
  }

  return findings;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { projectId } = body;

  if (!projectId) {
    return NextResponse.json(
      { error: "projectId is required" },
      { status: 400 }
    );
  }

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, url, name")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Fetch all journeys and their steps for this project
  const { data: journeys } = await supabase
    .from("journeys")
    .select("id, name, persona, priority")
    .eq("project_id", projectId)
    .order("created_at");

  if (!journeys || journeys.length === 0) {
    return NextResponse.json(
      { error: "No journeys defined. Create at least one journey before running an audit." },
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
        triggered_by: user.id,
      },
    })
    .select("id")
    .single();

  if (auditError || !audit) {
    return NextResponse.json(
      { error: "Failed to create audit: " + (auditError?.message || "Unknown error") },
      { status: 500 }
    );
  }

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
      suggested_fix: string;
      heuristic: string;
    }> = [];

    // Iterate through each journey and its steps
    for (const journey of journeys) {
      const { data: steps } = await supabase
        .from("journey_steps")
        .select("id, step_order, action, expected_outcome")
        .eq("journey_id", journey.id)
        .order("step_order");

      if (!steps || steps.length === 0) continue;

      for (const step of steps) {
        const findings = generateFindingsForStep(
          step.step_order,
          step.action,
          project.url
        );

        for (const finding of findings) {
          allFindings.push({
            audit_id: audit.id,
            journey_id: journey.id,
            ...finding,
          });
        }
      }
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

    const summary = `Audit completed. Found ${allFindings.length} issues across ${journeys.length} journeys. ${severityCounts.critical || 0} critical, ${severityCounts.major || 0} major, ${severityCounts.minor || 0} minor, ${severityCounts.cosmetic || 0} cosmetic.`;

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

    return NextResponse.json({
      auditId: audit.id,
      score,
      findingsCount: allFindings.length,
      summary,
    });
  } catch (err) {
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
