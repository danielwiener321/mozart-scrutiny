"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import * as Tabs from "@radix-ui/react-tabs";
import {
  ArrowLeft,
  Globe,
  Loader2,
  Plus,
  Search,
  Route,
  AlertTriangle,
  FileText,
  Trash2,
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  Brain,
  Sparkles,
  Zap,
  BookOpen,
  Settings as SettingsIcon,
  GitCompare,
  Terminal,
} from "lucide-react";
import { Skeleton } from "@/components/skeleton";

interface Project {
  id: string;
  name: string;
  url: string | null;
  description: string | null;
  product_summary: string | null;
  created_at: string;
}

interface CrawlJob {
  id: string;
  status: string;
  pages_found: number;
  pages_crawled: number;
  error: string | null;
  created_at: string;
  completed_at: string | null;
}

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [crawling, setCrawling] = useState(false);
  const [crawlResult, setCrawlResult] = useState<string | null>(null);
  const [knowledgeCount, setKnowledgeCount] = useState(0);
  const [pagesCrawledCount, setPagesCrawledCount] = useState(0);
  const [featuresCount, setFeaturesCount] = useState(0);
  const [journeyCount, setJourneyCount] = useState(0);
  const [auditCount, setAuditCount] = useState(0);
  const [findingCount, setFindingCount] = useState(0);
  const [latestCrawl, setLatestCrawl] = useState<CrawlJob | null>(null);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [summaryResult, setSummaryResult] = useState<string | null>(null);
  const [generatingJourneys, setGeneratingJourneys] = useState(false);
  const [journeyGenResult, setJourneyGenResult] = useState<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    loadAll();
  }, [projectId]);

  async function loadAll() {
    const { data } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();
    setProject(data);

    const { count: kc } = await supabase
      .from("knowledge_items")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId);
    setKnowledgeCount(kc || 0);

    // Count pages crawled
    const { count: pc } = await supabase
      .from("knowledge_items")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId)
      .eq("type", "page");
    setPagesCrawledCount(pc || 0);

    // Count all crawled knowledge items (pages)
    const { count: fc } = await supabase
      .from("knowledge_items")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId)
      .eq("source", "crawl");
    setFeaturesCount(fc || 0);

    const { count: jc } = await supabase
      .from("journeys")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId);
    setJourneyCount(jc || 0);

    const { count: ac } = await supabase
      .from("audits")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId);
    setAuditCount(ac || 0);

    // Count findings through audits
    const { data: audits } = await supabase
      .from("audits")
      .select("id")
      .eq("project_id", projectId);
    if (audits && audits.length > 0) {
      const { count: fic } = await supabase
        .from("findings")
        .select("id", { count: "exact", head: true })
        .in(
          "audit_id",
          audits.map((a) => a.id)
        );
      setFindingCount(fic || 0);
    }

    // Get latest crawl job
    const { data: crawlJobs } = await supabase
      .from("crawl_jobs")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(1);
    if (crawlJobs && crawlJobs.length > 0) {
      setLatestCrawl(crawlJobs[0]);
    }

    setLoading(false);
  }

  async function handleCrawl() {
    if (!project?.url) return;
    setCrawling(true);
    setCrawlResult(null);

    try {
      const res = await fetch("/api/crawl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: project.url, projectId }),
      });
      const data = await res.json();
      if (res.ok) {
        const pagesProcessed = data.pagesProcessed ?? 0;
        if (pagesProcessed === 0) {
          toast.warning("Crawl finished but 0 pages were found. The site may be blocking crawlers or the URL may be inaccessible.");
          setCrawlResult(`Error: 0 pages crawled — the site may be blocking crawlers or the URL may be inaccessible.`);
        } else {
          toast.success(`Crawled ${pagesProcessed} pages successfully`);
          setCrawlResult(`Crawled ${pagesProcessed} pages successfully.`);
        }
        // Refresh counts
        const { count } = await supabase
          .from("knowledge_items")
          .select("id", { count: "exact", head: true })
          .eq("project_id", projectId);
        setKnowledgeCount(count || 0);
        const { count: pc } = await supabase
          .from("knowledge_items")
          .select("id", { count: "exact", head: true })
          .eq("project_id", projectId)
          .eq("type", "page");
        setPagesCrawledCount(pc || 0);
        // Re-fetch crawl job to update status display
        const { data: crawlJobs } = await supabase
          .from("crawl_jobs")
          .select("*")
          .eq("project_id", projectId)
          .order("created_at", { ascending: false })
          .limit(1);
        if (crawlJobs && crawlJobs.length > 0) {
          setLatestCrawl(crawlJobs[0]);
        }
      } else {
        toast.error(data.error || "Crawl failed");
        setCrawlResult(`Error: ${data.error}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Crawl failed. Please try again.";
      toast.error(msg);
      setCrawlResult(msg);
    }
    setCrawling(false);
  }

  async function handleGenerateSummary() {
    setGeneratingSummary(true);
    setSummaryResult(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/generate-summary`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Summary generated!");
        setSummaryResult("Summary generated successfully.");
        setProject((prev) =>
          prev ? { ...prev, product_summary: data.summary } : prev
        );
      } else {
        toast.error(data.error || "Summary generation failed");
        setSummaryResult(`Error: ${data.error}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Summary generation failed";
      toast.error(msg);
      setSummaryResult(msg);
    }
    setGeneratingSummary(false);
  }

  async function handleGenerateJourneys() {
    setGeneratingJourneys(true);
    setJourneyGenResult(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/generate-journeys`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Generated ${data.journeysGenerated} journeys`);
        setJourneyGenResult(
          `Generated ${data.journeysGenerated} journeys: ${data.journeys.map((j: { name: string }) => j.name).join(", ")}`
        );
        // Refresh journey count
        const { count: jc } = await supabase
          .from("journeys")
          .select("id", { count: "exact", head: true })
          .eq("project_id", projectId);
        setJourneyCount(jc || 0);
      } else {
        toast.error(data.error || "Journey generation failed");
        setJourneyGenResult(`Error: ${data.error}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Journey generation failed";
      toast.error(msg);
      setJourneyGenResult(msg);
    }
    setGeneratingJourneys(false);
  }

  async function handleDelete() {
    if (
      !confirm(
        "Are you sure you want to delete this project? This cannot be undone."
      )
    )
      return;
    await supabase.from("projects").delete().eq("id", projectId);
    toast.success("Project deleted");
    router.push("/dashboard/projects");
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-4 w-24" />
        <Skeleton variant="heading" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border bg-card p-5 space-y-3">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-7 w-10" />
            </div>
          ))}
        </div>
        <Skeleton variant="card" className="h-40" />
        <Skeleton variant="card" className="h-32" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Project not found.</p>
        <Link
          href="/dashboard/projects"
          className="text-primary text-sm hover:underline mt-2 inline-block"
        >
          Back to projects
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/projects"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft size={14} />
          Back to projects
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold truncate">{project.name}</h1>
            {project.url && (
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1 min-w-0">
                <Globe size={14} className="shrink-0" />
                <a
                  href={project.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground truncate"
                >
                  {project.url}
                </a>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/dashboard/projects/${projectId}/settings`}
              className="rounded-lg border border-border p-2 text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors"
            >
              <SettingsIcon size={16} />
            </Link>
            <button
              onClick={handleDelete}
              className="rounded-lg border border-border p-2 text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
        {project.description && (
          <p className="text-sm text-muted-foreground mt-2">
            {project.description}
          </p>
        )}
      </div>

      <Tabs.Root defaultValue="overview">
        <Tabs.List className="flex gap-1 border-b border-border overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
          {[
            { value: "overview", label: "Overview" },
            { value: "knowledge", label: `Knowledge (${knowledgeCount})` },
            { value: "journeys", label: `Journeys (${journeyCount})` },
            { value: "audits", label: `Audits (${auditCount})` },
            { value: "findings", label: `Findings (${findingCount})` },
          ].map((tab) => (
            <Tabs.Trigger
              key={tab.value}
              value={tab.value}
              className="px-4 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-foreground transition-colors -mb-px whitespace-nowrap"
            >
              {tab.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value="overview" className="pt-6">
          {/* Stats Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <FileText size={16} />
                <span className="text-xs font-medium uppercase">Knowledge</span>
              </div>
              <p className="text-2xl font-bold">{knowledgeCount}</p>
              <p className="text-xs text-muted-foreground">total items</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Route size={16} />
                <span className="text-xs font-medium uppercase">Journeys</span>
              </div>
              <p className="text-2xl font-bold">{journeyCount}</p>
              <p className="text-xs text-muted-foreground">user journeys</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Search size={16} />
                <span className="text-xs font-medium uppercase">Audits</span>
              </div>
              <p className="text-2xl font-bold">{auditCount}</p>
              <p className="text-xs text-muted-foreground">completed</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <AlertTriangle size={16} />
                <span className="text-xs font-medium uppercase">Findings</span>
              </div>
              <p className="text-2xl font-bold">{findingCount}</p>
              <p className="text-xs text-muted-foreground">issues found</p>
            </div>
          </div>

          {/* Crawl Progress */}
          <div className="mt-6 rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Globe size={16} />
                Crawl Status
              </h3>
              <Link
                href={`/dashboard/projects/${projectId}/knowledge`}
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                <Brain size={12} />
                View Knowledge Graph
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 mt-3">
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground uppercase">
                  Pages Crawled
                </p>
                <p className="text-lg font-bold">{pagesCrawledCount}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground uppercase">
                  Pages in Brain
                </p>
                <p className="text-lg font-bold">{featuresCount}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground uppercase">
                  Crawl Status
                </p>
                <p className="text-lg font-bold capitalize">
                  {latestCrawl ? latestCrawl.status : crawling ? "Running" : "Not started"}
                </p>
              </div>
            </div>
            {project.url && (
              <div className="mt-4">
                <button
                  onClick={handleCrawl}
                  disabled={crawling}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {crawling ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Search size={16} />
                  )}
                  {crawling ? "Crawling..." : "Crawl Website"}
                </button>
                {crawlResult && (
                  <div className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${crawlResult.startsWith("Error:") ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-green-500/40 bg-green-500/10 text-green-400"}`}>
                    {crawlResult.startsWith("Error:") ? (
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    ) : (
                      <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                    )}
                    <span>{crawlResult.startsWith("Error:") ? crawlResult.replace("Error: ", "") : crawlResult}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Product Summary */}
          <div className="mt-6 rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <BookOpen size={16} />
                Product Summary
              </h3>
              <button
                onClick={handleGenerateSummary}
                disabled={generatingSummary || knowledgeCount === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 self-start sm:self-auto"
              >
                {generatingSummary ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Sparkles size={12} />
                )}
                {generatingSummary
                  ? "Generating..."
                  : project.product_summary
                    ? "Regenerate"
                    : "Generate Summary"}
              </button>
            </div>
            {project.product_summary ? (
              <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                {project.product_summary}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground italic">
                {knowledgeCount === 0
                  ? "Crawl the website first to generate a product summary."
                  : "Click 'Generate Summary' to create an AI-powered product overview."}
              </p>
            )}
            {summaryResult && (
              <div className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${summaryResult.startsWith("Error:") ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-green-500/40 bg-green-500/10 text-green-400"}`}>
                {summaryResult.startsWith("Error:") ? (
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                ) : (
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                )}
                <span>{summaryResult.startsWith("Error:") ? summaryResult.replace("Error: ", "") : summaryResult}</span>
                {summaryResult.startsWith("Error:") && summaryResult.includes("API key") && (
                  <Link href="/dashboard/settings" className="ml-auto shrink-0 font-medium underline">
                    Add key →
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Auto-Generate Journeys */}
          <div className="mt-6 rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Zap size={16} />
                Auto-Generate Journeys
              </h3>
              <button
                onClick={handleGenerateJourneys}
                disabled={generatingJourneys || knowledgeCount === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 self-start sm:self-auto"
              >
                {generatingJourneys ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Zap size={12} />
                )}
                {generatingJourneys
                  ? "Generating..."
                  : "Generate Journeys from Knowledge"}
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              Use the Product Brain to automatically generate user journeys based
              on crawled pages and extracted features.
            </p>
            {journeyGenResult && (
              <div className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${journeyGenResult.startsWith("Error:") ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-green-500/40 bg-green-500/10 text-green-400"}`}>
                {journeyGenResult.startsWith("Error:") ? (
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                ) : (
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                )}
                <span>{journeyGenResult.startsWith("Error:") ? journeyGenResult.replace("Error: ", "") : journeyGenResult}</span>
                {journeyGenResult.startsWith("Error:") && journeyGenResult.includes("API key") && (
                  <Link href="/dashboard/settings" className="ml-auto shrink-0 font-medium underline">
                    Add key →
                  </Link>
                )}
              </div>
            )}
          </div>
        </Tabs.Content>

        <Tabs.Content value="knowledge" className="pt-6">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">
              {knowledgeCount} knowledge items
            </p>
            <Link
              href={`/dashboard/projects/${projectId}/knowledge`}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Brain size={16} />
              Open Knowledge Graph
            </Link>
          </div>
          <KnowledgeTab projectId={projectId} />
        </Tabs.Content>

        <Tabs.Content value="journeys" className="pt-6">
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Route size={32} className="text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground mb-4">
              Define user journeys to audit
            </p>
            <div className="flex gap-3">
              <Link
                href={`/dashboard/projects/${projectId}/journeys`}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Route size={16} />
                Manage Journeys
              </Link>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="audits" className="pt-6">
          <AuditsTab projectId={projectId} />
        </Tabs.Content>

        <Tabs.Content value="findings" className="pt-6">
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <AlertTriangle size={32} className="text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground mb-4">
              View all findings for this project
            </p>
            <Link
              href={`/dashboard/projects/${projectId}/findings`}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <AlertTriangle size={16} />
              View Findings
            </Link>
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}

interface AuditLogEntry {
  message: string;
  timestamp: Date;
  type: "info" | "success" | "error";
}

function AuditsTab({ projectId }: { projectId: string }) {
  const [audits, setAudits] = useState<
    {
      id: string;
      status: string;
      score: number | null;
      summary: string | null;
      created_at: string;
      completed_at: string | null;
    }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState("");
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    loadAudits();
  }, [projectId]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [auditLog]);

  async function loadAudits() {
    const { data } = await supabase
      .from("audits")
      .select("id, status, score, summary, created_at, completed_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });
    setAudits(data || []);
    setLoading(false);
  }

  function addLog(message: string, type: AuditLogEntry["type"] = "info") {
    setAuditLog((prev) => [...prev, { message, timestamp: new Date(), type }]);
  }

  async function handleRunAudit() {
    setRunning(true);
    setRunError("");
    setAuditLog([]);

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 59000);
      const res = await fetch("/api/audits/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      // If not SSE (error response), handle as JSON
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("text/event-stream")) {
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Failed to run audit");
          setRunError(data.error || "Failed to run audit");
          setRunning(false);
          return;
        }
      }

      // Read the SSE stream
      const reader = res.body?.getReader();
      if (!reader) {
        setRunError("Failed to read audit stream");
        setRunning(false);
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        let currentEvent = "";
        for (const line of lines) {
          if (line.startsWith("event: ")) {
            currentEvent = line.slice(7).trim();
          } else if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (currentEvent === "progress") {
                addLog(data.message, "info");
              } else if (currentEvent === "complete") {
                addLog(data.message, "success");
                toast.success(`Audit complete! Score: ${data.score}/100`);
                await loadAudits();
                // Navigate after a brief moment so user can see the final log
                setTimeout(() => {
                  router.push(`/dashboard/projects/${projectId}/audits/${data.auditId}`);
                }, 1500);
              } else if (currentEvent === "error") {
                addLog(data.message, "error");
                toast.error(data.message);
                setRunError(data.message);
              }
            } catch {
              // skip malformed JSON
            }
            currentEvent = "";
          }
        }
      }
    } catch (err) {
      let msg = "Failed to run audit. Please try again.";
      if (err instanceof DOMException && err.name === "AbortError") {
        msg = "Audit is taking longer than expected. Refresh this page in a moment — it may have completed in the background.";
      } else if (err instanceof Error) {
        msg = err.message;
      }
      addLog(msg, "error");
      toast.error(msg);
      setRunError(msg);
    }
    setRunning(false);
  }

  const statusIcons: Record<string, React.ReactNode> = {
    completed: <CheckCircle2 size={14} className="text-green-500" />,
    running: <Loader2 size={14} className="animate-spin text-blue-500" />,
    failed: <XCircle size={14} className="text-red-500" />,
    pending: <Clock size={14} className="text-zinc-400" />,
    cancelled: <XCircle size={14} className="text-zinc-400" />,
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <div className="h-4 w-4 rounded-full bg-muted animate-pulse" />
              <div className="space-y-1.5">
                <div className="h-4 w-24 rounded bg-muted animate-pulse" />
                <div className="h-3 w-32 rounded bg-muted animate-pulse" />
              </div>
            </div>
            <div className="h-5 w-12 rounded bg-muted animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-muted-foreground">
          {audits.length} audit{audits.length !== 1 ? "s" : ""} run
        </p>
        <div className="flex items-center gap-2">
          {audits.length >= 2 && (
            <Link
              href={`/dashboard/projects/${projectId}/audits/compare`}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent transition-colors"
            >
              <GitCompare size={16} />
              Compare
            </Link>
          )}
          <button
            onClick={handleRunAudit}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {running ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Play size={16} />
            )}
            {running ? "Running Audit..." : "Run Audit"}
          </button>
        </div>
      </div>

      {/* Streaming audit log */}
      {auditLog.length > 0 && (
        <div className="rounded-xl border border-border bg-zinc-950 overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-zinc-900/50">
            <Terminal size={14} className="text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground">Audit Log</span>
            {running && <Loader2 size={12} className="animate-spin text-blue-400 ml-auto" />}
          </div>
          <div className="max-h-64 overflow-y-auto p-3 space-y-1 font-mono text-xs">
            {auditLog.map((entry, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-zinc-600 shrink-0 tabular-nums">
                  {entry.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
                <span
                  className={
                    entry.type === "error"
                      ? "text-red-400"
                      : entry.type === "success"
                        ? "text-green-400"
                        : "text-zinc-300"
                  }
                >
                  {entry.message}
                </span>
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </div>
      )}

      {runError && !running && (
        <div className="flex items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3">
          <XCircle size={16} className="text-destructive shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-destructive">Audit failed</p>
            <p className="text-sm text-destructive/80 mt-0.5">{runError}</p>
          </div>
          <button onClick={() => setRunError("")} className="text-destructive/60 hover:text-destructive shrink-0">
            <XCircle size={14} />
          </button>
        </div>
      )}

      {audits.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
          <Search size={32} className="text-muted-foreground mb-3" />
          <h3 className="text-sm font-semibold">No audits yet</h3>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Run your first audit to discover UX issues
          </p>
          <button
            onClick={handleRunAudit}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {running ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
            {running ? "Running..." : "Run First Audit"}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {audits.map((audit) => (
            <Link
              key={audit.id}
              href={`/dashboard/projects/${projectId}/audits/${audit.id}`}
              className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 hover:bg-accent/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                {statusIcons[audit.status] || statusIcons.pending}
                <div>
                  <p className="text-sm font-medium capitalize">
                    {audit.status}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(audit.created_at).toLocaleDateString()} at{" "}
                    {new Date(audit.created_at).toLocaleTimeString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                {audit.score !== null && (
                  <span
                    className={`text-sm font-bold ${
                      audit.score >= 80
                        ? "text-green-500"
                        : audit.score >= 60
                          ? "text-yellow-500"
                          : audit.score >= 40
                            ? "text-orange-500"
                            : "text-red-500"
                    }`}
                  >
                    {audit.score}/100
                  </span>
                )}
                <ArrowLeft
                  size={14}
                  className="rotate-180 text-muted-foreground"
                />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function KnowledgeTab({ projectId }: { projectId: string }) {
  const [items, setItems] = useState<
    {
      id: string;
      title: string | null;
      type: string;
      source: string;
      url: string | null;
      created_at: string;
    }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("knowledge_items")
        .select("id, title, type, source, url, created_at")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false })
        .limit(50);
      setItems(data || []);
      setLoading(false);
    }
    load();
  }, [projectId]);

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <FileText size={32} className="text-muted-foreground mb-3" />
        <p className="text-sm text-muted-foreground">
          No knowledge items yet. Use the crawler to ingest website data.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3"
        >
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">
              {item.title || item.url || "Untitled"}
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {item.type}
              </span>
              <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {item.source}
              </span>
            </div>
          </div>
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-3 text-xs text-primary hover:underline shrink-0"
            >
              Visit
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
