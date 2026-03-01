"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  Loader2,
  Github,
  BarChart3,
  Plug,
  CheckCircle2,
  XCircle,
  Trash2,
  ExternalLink,
} from "lucide-react";

interface Project {
  id: string;
  name: string;
}

interface Integration {
  id: string;
  project_id: string;
  provider: string;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export default function IntegrationsPage() {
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
  const searchParams = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [linearKey, setLinearKey] = useState("");
  const [connectingLinear, setConnectingLinear] = useState(false);
  const [linearError, setLinearError] = useState("");
  const [linearSuccess, setLinearSuccess] = useState("");
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const supabase = createClient();

  const successParam = searchParams.get("success");
  const errorParam = searchParams.get("error");

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (selectedProject) {
      loadIntegrations(selectedProject);
    }
  }, [selectedProject]);

  async function loadData() {
    const { data } = await supabase
      .from("projects")
      .select("id, name")
      .order("created_at", { ascending: false });
    setProjects(data || []);
    if (data && data.length > 0) {
      setSelectedProject(data[0].id);
    }
    setLoading(false);
  }

  async function loadIntegrations(projectId: string) {
    const { data } = await supabase
      .from("integrations")
      .select("*")
      .eq("project_id", projectId);
    setIntegrations(data || []);
  }

  function getIntegration(provider: string) {
    return integrations.find((i) => i.provider === provider);
  }

  async function connectGitHub() {
    if (!selectedProject) return;
    window.location.href = `/api/auth/github?projectId=${selectedProject}`;
  }

  async function connectLinear() {
    if (!selectedProject || !linearKey.trim()) return;
    setConnectingLinear(true);
    setLinearError("");
    setLinearSuccess("");

    try {
      const res = await fetch("/api/integrations/linear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProject,
          apiKey: linearKey.trim(),
        }),
      });
      const data = await res.json();

      if (res.ok) {
        toast.success("Linear connected successfully!");
        setLinearSuccess(
          `Connected! Found ${data.teams} teams, ${data.projects} projects, ${data.issues} issues.`
        );
        setLinearKey("");
        loadIntegrations(selectedProject);
      } else {
        toast.error(data.error || "Failed to connect");
        setLinearError(data.error || "Failed to connect");
      }
    } catch {
      toast.error("Failed to connect to Linear");
      setLinearError("Failed to connect to Linear");
    }

    setConnectingLinear(false);
  }

  async function disconnectIntegration(provider: string) {
    if (!selectedProject) return;
    if (!confirm(`Disconnect ${provider}? This will remove the stored credentials.`))
      return;

    setDisconnecting(provider);

    if (provider === "linear") {
      await fetch("/api/integrations/linear", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: selectedProject }),
      });
    } else {
      await supabase
        .from("integrations")
        .delete()
        .eq("project_id", selectedProject)
        .eq("provider", provider);
    }

    setDisconnecting(null);
    loadIntegrations(selectedProject);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Plug size={40} className="text-muted-foreground mb-4" />
        <h2 className="text-lg font-semibold">No projects yet</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Create a project first to connect integrations.
        </p>
      </div>
    );
  }

  const githubIntegration = getIntegration("github");
  const linearIntegration = getIntegration("linear");

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Integrations</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Connect external services to enrich your Product Brain.
        </p>
      </div>

      {/* Status messages */}
      {successParam === "github" && (
        <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-500">
          <CheckCircle2 size={16} />
          GitHub connected successfully!
        </div>
      )}
      {errorParam && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500">
          <XCircle size={16} />
          Connection failed: {errorParam.replace(/_/g, " ")}
        </div>
      )}

      {/* Project selector */}
      <div>
        <label className="block text-sm font-medium mb-2">Project</label>
        <select
          value={selectedProject}
          onChange={(e) => setSelectedProject(e.target.value)}
          className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* GitHub Integration */}
      <div className="rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-muted p-2">
              <Github size={20} className="text-muted-foreground" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">GitHub</h3>
              <p className="text-xs text-muted-foreground">
                Connect to fetch repo data, issues, and PRs
              </p>
            </div>
          </div>
          {githubIntegration ? (
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs text-green-500">
                <CheckCircle2 size={12} />
                Connected
              </span>
              <button
                onClick={() => disconnectIntegration("github")}
                disabled={disconnecting === "github"}
                className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-destructive hover:border-destructive disabled:opacity-50"
              >
                {disconnecting === "github" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Trash2 size={14} />
                )}
              </button>
            </div>
          ) : (
            <button
              onClick={connectGitHub}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Github size={14} />
              Connect
            </button>
          )}
        </div>

        {githubIntegration && githubIntegration.config && (
          <div className="px-5 py-4 space-y-3">
            {(githubIntegration.config as { github_login?: string }).github_login && (
              <p className="text-sm">
                Connected as{" "}
                <span className="font-mono font-medium">
                  {(githubIntegration.config as { github_login: string }).github_login}
                </span>
              </p>
            )}
            {Array.isArray((githubIntegration.config as { repos?: unknown[] }).repos) && (
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase mb-2">
                  Accessible Repos
                </p>
                <div className="space-y-1">
                  {(
                    (githubIntegration.config as {
                      repos: Array<{
                        full_name: string;
                        html_url: string;
                        description: string | null;
                      }>;
                    }).repos
                  )
                    .slice(0, 5)
                    .map(
                      (
                        repo: {
                          full_name: string;
                          html_url: string;
                          description: string | null;
                        },
                        idx: number
                      ) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
                        >
                          <span className="text-sm font-mono">
                            {repo.full_name}
                          </span>
                          <a
                            href={repo.html_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      )
                    )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Linear Integration */}
      <div className="rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-muted p-2">
              <BarChart3 size={20} className="text-muted-foreground" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Linear</h3>
              <p className="text-xs text-muted-foreground">
                Connect to import teams, projects, and issues
              </p>
            </div>
          </div>
          {linearIntegration ? (
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs text-green-500">
                <CheckCircle2 size={12} />
                Connected
              </span>
              <button
                onClick={() => disconnectIntegration("linear")}
                disabled={disconnecting === "linear"}
                className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-destructive hover:border-destructive disabled:opacity-50"
              >
                {disconnecting === "linear" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Trash2 size={14} />
                )}
              </button>
            </div>
          ) : null}
        </div>

        <div className="px-5 py-4 space-y-3">
          {linearIntegration && linearIntegration.config ? (
            <div className="space-y-3">
              <p className="text-sm">
                Connected as{" "}
                <span className="font-medium">
                  {(linearIntegration.config as { user_name?: string }).user_name || "Unknown"}
                </span>
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-muted/50 p-3 text-center">
                  <p className="text-lg font-bold">
                    {Array.isArray((linearIntegration.config as { teams?: unknown[] }).teams)
                      ? (linearIntegration.config as { teams: unknown[] }).teams.length
                      : 0}
                  </p>
                  <p className="text-xs text-muted-foreground">Teams</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3 text-center">
                  <p className="text-lg font-bold">
                    {Array.isArray(
                      (linearIntegration.config as { projects?: unknown[] }).projects
                    )
                      ? (linearIntegration.config as { projects: unknown[] }).projects.length
                      : 0}
                  </p>
                  <p className="text-xs text-muted-foreground">Projects</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3 text-center">
                  <p className="text-lg font-bold">
                    {(linearIntegration.config as { recent_issues_count?: number })
                      .recent_issues_count || 0}
                  </p>
                  <p className="text-xs text-muted-foreground">Issues</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Enter your Linear API key. You can create one at Linear Settings
                &rarr; API &rarr; Personal API keys.
              </p>
              {linearError && (
                <p className="text-xs text-destructive">{linearError}</p>
              )}
              {linearSuccess && (
                <p className="text-xs text-green-500">{linearSuccess}</p>
              )}
              <input
                type="password"
                value={linearKey}
                onChange={(e) => setLinearKey(e.target.value)}
                placeholder="lin_api_..."
                className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm font-mono placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={connectLinear}
                disabled={!linearKey.trim() || connectingLinear}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {connectingLinear ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <BarChart3 size={14} />
                )}
                {connectingLinear ? "Connecting..." : "Connect Linear"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
