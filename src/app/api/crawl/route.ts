import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import { createClient } from "@/lib/supabase/server";

const MAX_PAGES = 50;
const TIMEOUT_MS = 10000;

interface CrawlResult {
  url: string;
  title: string;
  headings: string[];
  links: string[];
  forms: { action: string; method: string; fields: string[] }[];
  meta: Record<string, string>;
  images: { src: string; alt: string }[];
}

export async function POST(request: NextRequest) {
  console.log(`[scrutiny] POST /api/crawl — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] POST /api/crawl — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  console.log(`[scrutiny] POST /api/crawl — user=${user.id}`);

  const body = await request.json();
  const { url, projectId } = body;

  if (!url || !projectId) {
    return NextResponse.json(
      { error: "url and projectId are required" },
      { status: 400 }
    );
  }

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Create crawl job record
  const { data: crawlJob, error: crawlJobError } = await supabase
    .from("crawl_jobs")
    .insert({
      project_id: projectId,
      status: "running",
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (crawlJobError || !crawlJob) {
    return NextResponse.json(
      { error: "Failed to create crawl job" },
      { status: 500 }
    );
  }

  try {
    const baseUrl = new URL(url);
    const visited = new Set<string>();
    const toVisit = [baseUrl.href];
    const results: CrawlResult[] = [];

    while (toVisit.length > 0 && visited.size < MAX_PAGES) {
      const currentUrl = toVisit.shift()!;

      // Normalize URL
      const normalizedUrl = normalizeUrl(currentUrl);
      if (visited.has(normalizedUrl)) continue;
      visited.add(normalizedUrl);

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

        const response = await fetch(currentUrl, {
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Scrutiny UX Auditor Bot/1.0 (compatible; +https://scrutiny.app)",
          },
        });

        clearTimeout(timeout);

        if (
          !response.ok ||
          !response.headers.get("content-type")?.includes("text/html")
        ) {
          continue;
        }

        const html = await response.text();
        const $ = cheerio.load(html);

        // Extract data
        const title = $("title").text().trim();

        const headings: string[] = [];
        $("h1, h2, h3, h4, h5, h6").each((_, el) => {
          const text = $(el).text().trim();
          if (text) headings.push(text);
        });

        const links: string[] = [];
        $("a[href]").each((_, el) => {
          const href = $(el).attr("href");
          if (!href) return;

          try {
            const absoluteUrl = new URL(href, currentUrl);
            // Only follow same-origin links
            if (absoluteUrl.hostname === baseUrl.hostname) {
              const clean = normalizeUrl(absoluteUrl.href);
              if (!visited.has(clean)) {
                links.push(absoluteUrl.href);
                toVisit.push(absoluteUrl.href);
              }
            }
          } catch {
            // Invalid URL, skip
          }
        });

        const forms: CrawlResult["forms"] = [];
        $("form").each((_, el) => {
          const fields: string[] = [];
          $(el)
            .find("input, select, textarea")
            .each((_, field) => {
              const name =
                $(field).attr("name") ||
                $(field).attr("id") ||
                $(field).attr("type") ||
                "unknown";
              fields.push(name);
            });
          forms.push({
            action: $(el).attr("action") || "",
            method: $(el).attr("method") || "get",
            fields,
          });
        });

        const meta: Record<string, string> = {};
        $("meta").each((_, el) => {
          const name =
            $(el).attr("name") || $(el).attr("property") || "";
          const content = $(el).attr("content") || "";
          if (name && content) {
            meta[name] = content;
          }
        });

        const images: CrawlResult["images"] = [];
        $("img").each((_, el) => {
          const src = $(el).attr("src") || "";
          const alt = $(el).attr("alt") || "";
          if (src) images.push({ src, alt });
        });

        results.push({
          url: currentUrl,
          title,
          headings,
          links: links.slice(0, 20),
          forms,
          meta,
          images: images.slice(0, 20),
        });

        // Update crawl job progress periodically
        if (results.length % 5 === 0) {
          await supabase
            .from("crawl_jobs")
            .update({
              pages_found: visited.size + toVisit.length,
              pages_crawled: results.length,
            })
            .eq("id", crawlJob.id);
        }
      } catch {
        // Skip failed pages
        continue;
      }
    }

    // Store results in knowledge_items
    const knowledgeItems = results.map((result) => ({
      project_id: projectId,
      source: "crawl" as const,
      type: "page" as const,
      title: result.title || result.url,
      content: JSON.stringify({
        headings: result.headings,
        forms: result.forms,
        meta: result.meta,
        images: result.images,
      }),
      url: result.url,
      metadata: {
        headings_count: result.headings.length,
        forms_count: result.forms.length,
        images_count: result.images.length,
        links_count: result.links.length,
      },
    }));

    if (knowledgeItems.length > 0) {
      // Delete existing crawl data for this project
      await supabase
        .from("knowledge_items")
        .delete()
        .eq("project_id", projectId)
        .eq("source", "crawl");

      // Insert new data
      const { error: insertError } = await supabase
        .from("knowledge_items")
        .insert(knowledgeItems);

      if (insertError) {
        await supabase
          .from("crawl_jobs")
          .update({
            status: "failed",
            error: `Failed to store results: ${insertError.message}`,
            completed_at: new Date().toISOString(),
          })
          .eq("id", crawlJob.id);

        return NextResponse.json(
          { error: `Failed to store results: ${insertError.message}` },
          { status: 500 }
        );
      }
    }

    // Mark crawl job complete
    await supabase
      .from("crawl_jobs")
      .update({
        status: "completed",
        pages_found: visited.size,
        pages_crawled: results.length,
        completed_at: new Date().toISOString(),
      })
      .eq("id", crawlJob.id);

    console.log(`[scrutiny] POST /api/crawl — success, pages=${results.length}`);
    return NextResponse.json({
      crawlJobId: crawlJob.id,
      pagesProcessed: results.length,
      totalPagesFound: visited.size,
    });
  } catch (err) {
    console.log(`[scrutiny] POST /api/crawl — error: ${err instanceof Error ? err.message : err}`);
    // Mark crawl job failed
    await supabase
      .from("crawl_jobs")
      .update({
        status: "failed",
        error: err instanceof Error ? err.message : "Crawl failed",
        completed_at: new Date().toISOString(),
      })
      .eq("id", crawlJob.id);

    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Crawl failed",
      },
      { status: 500 }
    );
  }
}

function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    // Remove fragment and trailing slash
    u.hash = "";
    let path = u.pathname;
    if (path.length > 1 && path.endsWith("/")) {
      path = path.slice(0, -1);
    }
    return `${u.protocol}//${u.host}${path}${u.search}`;
  } catch {
    return url;
  }
}
