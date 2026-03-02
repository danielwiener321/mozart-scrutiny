import { crawlSite } from "./crawl-service";
import { extractFeatures, generateJourneys } from "./project-service";
import { runAudit } from "./audit-service";

export async function runFullPipeline(params: {
  url: string;
  supabase: any;
  provider: string;
  apiKey: string;
  userId: string;
  onProgress?: (stage: string, detail: string) => void;
}): Promise<{
  projectId: string;
  auditId: string;
  findings: any[];
  score: number;
}> {
  const { url, supabase, provider, apiKey, userId, onProgress } = params;
  const progress = onProgress || (() => {});

  // 1. Find or create project for this URL's domain
  progress("setup", "Finding or creating project...");
  const projectId = await findOrCreateProject({ url, userId, supabase });

  // 2. Crawl the site
  progress("crawling", "Crawling website...");
  const crawlResult = await crawlSite({ url, projectId, supabase });
  progress("crawling", `Found ${crawlResult.pagesProcessed} pages`);

  // 3. Extract features
  progress("analyzing", "Extracting features...");
  const featureResult = await extractFeatures({
    projectId,
    provider,
    apiKey,
    supabase,
  });
  progress("analyzing", `Extracted ${featureResult.featuresExtracted} features`);

  // 4. Generate journeys (with dedup built into generateJourneys)
  progress("journeys", "Generating user journeys...");
  const journeyResult = await generateJourneys({
    projectId,
    provider,
    apiKey,
    supabase,
  });
  progress(
    "journeys",
    `Generated ${journeyResult.journeysGenerated} journeys`
  );

  // 5. Run audit
  progress("auditing", "Running UX audit...");
  const auditResult = await runAudit({
    projectId,
    provider,
    apiKey,
    supabase,
    onProgress: (event, data) => {
      if (event === "progress" && data.message) {
        progress("auditing", data.message as string);
      }
    },
  });

  // 6. Fetch findings for the response
  const { data: findings } = await supabase
    .from("findings")
    .select(
      "id, severity, category, title, description, page_url, suggested_fix, heuristic, step_index"
    )
    .eq("audit_id", auditResult.auditId)
    .order("created_at");

  progress("complete", `Done! Score: ${auditResult.score}/100`);

  return {
    projectId,
    auditId: auditResult.auditId,
    findings: findings || [],
    score: auditResult.score,
  };
}

async function findOrCreateProject(params: {
  url: string;
  userId: string;
  supabase: any;
}): Promise<string> {
  const { url, userId, supabase } = params;

  // Extract domain for smart matching
  let domain: string;
  try {
    const parsed = new URL(url);
    domain = parsed.hostname;
  } catch {
    throw new Error(`Invalid URL: ${url}`);
  }

  // Check if user already has a project with the same domain
  const { data: existingProjects } = await supabase
    .from("projects")
    .select("id, url")
    .eq("user_id", userId);

  if (existingProjects) {
    for (const project of existingProjects) {
      if (!project.url) continue;
      try {
        const existingDomain = new URL(project.url).hostname;
        if (existingDomain === domain) {
          return project.id;
        }
      } catch {
        continue;
      }
    }
  }

  // No match — create a new project
  const name = domain.replace(/^www\./, "");
  const { data: newProject, error } = await supabase
    .from("projects")
    .insert({
      user_id: userId,
      name,
      url,
    })
    .select("id")
    .single();

  if (error || !newProject) {
    throw new Error("Failed to create project: " + (error?.message || "unknown error"));
  }

  return newProject.id;
}
