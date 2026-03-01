"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  Loader2,
  Github,
  BarChart3,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trash2,
  ExternalLink,
  RefreshCw,
  Ticket,
  Plug,
} from "lucide-react";

interface Integration {
  id: string;
  project_id: string;
  provider: string;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

interface Project {
  id: string;
  name: string;
  url: string | null;
}

export default function ProjectIntegrationsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      }
    >
      <IntegrationsContent />
    </Suspense>
  );
}

function IntegrationsContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = params.id as string;
  const supabase = createClient();

  const [project, setProject] = useState<Project | null>(null);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const [selectedRepo, setSelectedRepo] = useState("");
  const [selectedTeam, setSelectedTeam] = useState("");
  const [selectedJiraProject, setSelectedJiraProject] = useState("");

  const successParam = searchParams.get("success");
  const errorParam = searchParams.get("error");

  const loadIntegrations = useCallback(async () => {
    const { data } = await supabase
      .from("integrations")
      .select("*")
      .eq("project_id", projectId);
    setIntegrations(data || []);
  }, [projectId, supabase]);

  useEffect(() => {
    async function load() {
      const { data: proj } = await supabase
        .from("projects")
        .select("id, name, url")
        .eq("id", projectId)
        .single();
      setProject(proj);
      await loadIntegrations();
      setLoading(false);
    }
    load();
  }, [projectId, supabase, loadIntegrations]);

  useEffect(() => {
    if (successParam) {
      toast.success(
        `${successParam.charAt(0).toUpperCase() + successParam.slice(1)} connected successfully!`
      );
    }
    if (errorParam) {
      toast.error(`Connection failed: ${errorParam.replace(/_/g, " ")}`);
    }
  }, [successParam, errorParam]);

  function getIntegration(provider: string) {
    return integrations.find((i) => i.provider === provider);
  }

  async function disconnect(provider: string) {
    if (
      !confirm(
        `Disconnect ${provider}? This will remove stored credentials and synced data.`
      )
    )
      return;

    setDisconnecting(provider);

    await supabase
      .from("integrations")
      .delete()
      .eq("project_id", projectId)
      .eq("provider", provider);

    await supabase
      .from("knowledge_items")
      .delete()
      .eq("project_id", projectId)
      .eq("source", provider);

    setDisconnecting(null);
    toast.success(`${provider} disconnected`);
    loadIntegrations();
  }

  async function syncGitHub() {
    if (!selectedRepo) {
      toast.error("Select a repository to sync");
      return;
    }
    setSyncing("github");
    try {
      const res = await fetch("/api/integrations/github/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, repo: selectedRepo }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(
          `Synced ${data.items} items (${data.breakdown.docs} docs, ${data.breakdown.prs} PRs)`
        );
        loadIntegrations();
      } else {
        toast.error(data.error || "Sync failed");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "GitHub sync failed";
      toast.error(msg);
    }
    setSyncing(null);
  }

  async function syncLinear() {
    setSyncing("linear");
    try {
      const res = await fetch("/api/integrations/linear/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, teamId: selectedTeam || undefined }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(
          `Synced ${data.items} items (${data.breakdown.issues} issues, ${data.breakdown.cycles} cycles)`
        );
        loadIntegrations();
      } else {
        toast.error(data.error || "Sync failed");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Linear sync failed";
      toast.error(msg);
    }
    setSyncing(null);
  }

  async function syncJira() {
    setSyncing("jira");
    try {
      const res = await fetch("/api/integrations/jira/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          jiraProjectKey: selectedJiraProject || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Synced ${data.items} issues from Jira`);
        loadIntegrations();
      } else {
        toast.error(data.error || "Sync failed");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Jira sync failed";
      toast.error(msg);
    }
    setSyncing(null);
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
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-muted-foreground">Project not found</p>
      </div>
    );
  }

  const github = getIntegration("github");
  const linear = getIntegration("linear");
  const jira = getIntegration("jira");

  const ghConfig = github?.config as {
    github_login?: string;
    repos?: Array<{
      full_name: string;
      html_url: string;
      description: string | null;
      default_branch: string;
    }>;
    last_sync_at?: string;
    synced_repo?: string;
    items_synced?: number;
  } | null;

  const linearConfig = linear?.config as {
    user_name?: string;
    teams?: Array<{ id: string; name: string; key: string }>;
    last_sync_at?: string;
    items_synced?: number;
  } | null;

  const jiraConfig = jira?.config as {
    site_name?: string;
    site_url?: string;
    projects?: Array<{ id: string; key: string; name: string }>;
    last_sync_at?: string;
    items_synced?: number;
  } | null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={16} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Integrations</h1>
          <p className="text-sm text-muted-foreground">{project.name}</p>
        </div>
      </div>

      {/* Status messages */}
      {successParam && (
        <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-500">
          <CheckCircle2 size={16} />
          {successParam} connected successfully!
        </div>
      )}
      {errorParam && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500">
          <XCircle size={16} />
          Connection failed: {errorParam.replace(/_/g, " ")}
        </div>
      )}

      {/* GitHub Integration */}
      <IntegrationCard
        icon={<Github size={20} />}
        name="GitHub"
        description="Sync repo docs, PRs, and folder structure into Product Brain"
        connected={!!github}
        onConnect={() => {
          window.location.href = `/api/integrations/github/connect?projectId=${projectId}`;
        }}
        onDisconnect={() => disconnect("github")}
        disconnecting={disconnecting === "github"}
      >
        {github && ghConfig && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <p className="text-sm">
                Connected as{" "}
                <span className="font-mono font-medium">
                  {ghConfig.github_login}
                </span>
              </p>
              {ghConfig.last_sync_at && (
                <span className="text-xs text-muted-foreground">
                  Last sync: {new Date(ghConfig.last_sync_at).toLocaleDateString()}{" "}
                  ({ghConfig.items_synced} items)
                </span>
              )}
            </div>

            {ghConfig.repos && ghConfig.repos.length > 0 && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <select
                  value={selectedRepo}
                  onChange={(e) => setSelectedRepo(e.target.value)}
                  className="flex-1 rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="">Select a repo to sync...</option>
                  {ghConfig.repos.map((r) => (
                    <option key={r.full_name} value={r.full_name}>
                      {r.full_name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={syncGitHub}
                  disabled={!selectedRepo || syncing === "github"}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {syncing === "github" ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <RefreshCw size={14} />
                  )}
                  Sync
                </button>
              </div>
            )}
          </div>
        )}
      </IntegrationCard>

      {/* Linear Integration */}
      <IntegrationCard
        icon={<BarChart3 size={20} />}
        name="Linear"
        description="Sync issues, cycles, and roadmap data into Product Brain"
        connected={!!linear}
        onConnect={() => {
          window.location.href = `/api/integrations/linear/connect?projectId=${projectId}`;
        }}
        onDisconnect={() => disconnect("linear")}
        disconnecting={disconnecting === "linear"}
      >
        {linear && linearConfig && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <p className="text-sm">
                Connected as{" "}
                <span className="font-medium">
                  {linearConfig.user_name || "Unknown"}
                </span>
              </p>
              {linearConfig.last_sync_at && (
                <span className="text-xs text-muted-foreground">
                  Last sync:{" "}
                  {new Date(linearConfig.last_sync_at).toLocaleDateString()} (
                  {linearConfig.items_synced} items)
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                value={selectedTeam}
                onChange={(e) => setSelectedTeam(e.target.value)}
                className="flex-1 rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">All teams</option>
                {linearConfig.teams?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.key})
                  </option>
                ))}
              </select>
              <button
                onClick={syncLinear}
                disabled={syncing === "linear"}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {syncing === "linear" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                Sync
              </button>
            </div>
          </div>
        )}
      </IntegrationCard>

      {/* Jira Integration */}
      <IntegrationCard
        icon={<Ticket size={20} />}
        name="Jira"
        description="Sync Jira issues and export audit findings as tickets"
        connected={!!jira}
        onConnect={() => {
          window.location.href = `/api/integrations/jira/connect?projectId=${projectId}`;
        }}
        onDisconnect={() => disconnect("jira")}
        disconnecting={disconnecting === "jira"}
      >
        {jira && jiraConfig && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <p className="text-sm">
                Connected to{" "}
                <span className="font-medium">
                  {jiraConfig.site_name || "Jira"}
                </span>
                {jiraConfig.site_url && (
                  <a
                    href={jiraConfig.site_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-1 text-muted-foreground hover:text-foreground"
                  >
                    <ExternalLink size={12} className="inline" />
                  </a>
                )}
              </p>
              {jiraConfig.last_sync_at && (
                <span className="text-xs text-muted-foreground">
                  Last sync:{" "}
                  {new Date(jiraConfig.last_sync_at).toLocaleDateString()} (
                  {jiraConfig.items_synced} items)
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                value={selectedJiraProject}
                onChange={(e) => setSelectedJiraProject(e.target.value)}
                className="flex-1 rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">All projects</option>
                {jiraConfig.projects?.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.name} ({p.key})
                  </option>
                ))}
              </select>
              <button
                onClick={syncJira}
                disabled={syncing === "jira"}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {syncing === "jira" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                Sync
              </button>
            </div>
          </div>
        )}
      </IntegrationCard>

      {/* Quick links */}
      <div className="flex items-center gap-3 pt-2">
        <Link
          href={`/dashboard/projects/${projectId}/settings/auth-config`}
          className="text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
        >
          Configure audit authentication
        </Link>
        <span className="text-muted-foreground">|</span>
        <Link
          href={`/dashboard/projects/${projectId}/knowledge`}
          className="text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
        >
          View Product Brain
        </Link>
      </div>
    </div>
  );
}

function IntegrationCard({
  icon,
  name,
  description,
  connected,
  onConnect,
  onDisconnect,
  disconnecting,
  children,
}: {
  icon: React.ReactNode;
  name: string;
  description: string;
  connected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  disconnecting: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border px-4 sm:px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="rounded-lg bg-muted p-2 text-muted-foreground shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{name}</h3>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
        {connected ? (
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <span className="flex items-center gap-1.5 text-xs text-green-500">
              <CheckCircle2 size={12} />
              Connected
            </span>
            <button
              onClick={onDisconnect}
              disabled={disconnecting}
              className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-destructive hover:border-destructive disabled:opacity-50"
            >
              {disconnecting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Trash2 size={14} />
              )}
            </button>
          </div>
        ) : (
          <button
            onClick={onConnect}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 self-start sm:self-auto"
          >
            <Plug size={14} />
            Connect
          </button>
        )}
      </div>
      {children && <div className="px-4 sm:px-5 py-4">{children}</div>}
    </div>
  );
}
