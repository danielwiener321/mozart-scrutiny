"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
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
} from "lucide-react";

interface Project {
  id: string;
  name: string;
  url: string | null;
  description: string | null;
  created_at: string;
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
  const [journeyCount, setJourneyCount] = useState(0);
  const [auditCount, setAuditCount] = useState(0);
  const [findingCount, setFindingCount] = useState(0);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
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
        const { count: fc } = await supabase
          .from("findings")
          .select("id", { count: "exact", head: true })
          .in("audit_id", audits.map((a) => a.id));
        setFindingCount(fc || 0);
      }

      setLoading(false);
    }
    load();
  }, [projectId]);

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
        setCrawlResult(`Crawled ${data.pagesProcessed} pages successfully.`);
        // Refresh knowledge count
        const { count } = await supabase
          .from("knowledge_items")
          .select("id", { count: "exact", head: true })
          .eq("project_id", projectId);
        setKnowledgeCount(count || 0);
      } else {
        setCrawlResult(`Error: ${data.error}`);
      }
    } catch {
      setCrawlResult("Crawl failed. Please try again.");
    }
    setCrawling(false);
  }

  async function handleDelete() {
    if (!confirm("Are you sure you want to delete this project? This cannot be undone.")) return;
    await supabase.from("projects").delete().eq("id", projectId);
    router.push("/dashboard/projects");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Project not found.</p>
        <Link href="/dashboard/projects" className="text-primary text-sm hover:underline mt-2 inline-block">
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
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">{project.name}</h1>
            {project.url && (
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                <Globe size={14} />
                <a href={project.url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
                  {project.url}
                </a>
              </div>
            )}
          </div>
          <button
            onClick={handleDelete}
            className="rounded-lg border border-border p-2 text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
          >
            <Trash2 size={16} />
          </button>
        </div>
        {project.description && (
          <p className="text-sm text-muted-foreground mt-2">{project.description}</p>
        )}
      </div>

      <Tabs.Root defaultValue="overview">
        <Tabs.List className="flex gap-1 border-b border-border">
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
              className="px-4 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-foreground transition-colors -mb-px"
            >
              {tab.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value="overview" className="pt-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <FileText size={16} />
                <span className="text-xs font-medium uppercase">Knowledge</span>
              </div>
              <p className="text-2xl font-bold">{knowledgeCount}</p>
              <p className="text-xs text-muted-foreground">items crawled</p>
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

          {project.url && (
            <div className="mt-6 rounded-xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold mb-2">Web Crawler</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Crawl the website to build the Product Brain knowledge base.
              </p>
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
                <p className="mt-3 text-sm text-muted-foreground">{crawlResult}</p>
              )}
            </div>
          )}
        </Tabs.Content>

        <Tabs.Content value="knowledge" className="pt-6">
          <KnowledgeTab projectId={projectId} />
        </Tabs.Content>

        <Tabs.Content value="journeys" className="pt-6">
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Route size={32} className="text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground mb-4">
              Define user journeys to audit
            </p>
            <Link
              href={`/dashboard/projects/${projectId}/journeys`}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Route size={16} />
              Manage Journeys
            </Link>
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
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    loadAudits();
  }, [projectId]);

  async function loadAudits() {
    const { data } = await supabase
      .from("audits")
      .select("id, status, score, summary, created_at, completed_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });
    setAudits(data || []);
    setLoading(false);
  }

  async function handleRunAudit() {
    setRunning(true);
    setRunError("");
    try {
      const res = await fetch("/api/audits/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      const data = await res.json();
      if (res.ok) {
        router.push(`/dashboard/projects/${projectId}/audits/${data.auditId}`);
      } else {
        setRunError(data.error || "Failed to run audit");
        setRunning(false);
      }
    } catch {
      setRunError("Failed to run audit. Please try again.");
      setRunning(false);
    }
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
      <div className="flex justify-center py-8">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {audits.length} audit{audits.length !== 1 ? "s" : ""} run
        </p>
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

      {runError && (
        <p className="text-sm text-destructive">{runError}</p>
      )}

      {audits.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Search size={32} className="text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">
            No audits yet. Create journeys first, then run an audit.
          </p>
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
                  <p className="text-sm font-medium capitalize">{audit.status}</p>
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
                <ArrowLeft size={14} className="rotate-180 text-muted-foreground" />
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
    { id: string; title: string | null; type: string; source: string; url: string | null; created_at: string }[]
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
