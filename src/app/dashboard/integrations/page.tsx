"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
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
  Ticket,
  ArrowRight,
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
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const supabase = createClient();

  const successParam = searchParams.get("success");
  const errorParam = searchParams.get("error");

  const loadIntegrations = useCallback(
    async (projectId: string) => {
      const { data } = await supabase
        .from("integrations")
        .select("*")
        .eq("project_id", projectId);
      setIntegrations(data || []);
    },
    [supabase]
  );

  useEffect(() => {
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
    loadData();
  }, [supabase]);

  useEffect(() => {
    if (selectedProject) {
      loadIntegrations(selectedProject);
    }
  }, [selectedProject, loadIntegrations]);

  function getIntegration(provider: string) {
    return integrations.find((i) => i.provider === provider);
  }

  async function disconnectIntegration(provider: string) {
    if (!selectedProject) return;
    if (
      !confirm(
        `Disconnect ${provider}? This will remove the stored credentials and synced data.`
      )
    )
      return;

    setDisconnecting(provider);

    await supabase
      .from("integrations")
      .delete()
      .eq("project_id", selectedProject)
      .eq("provider", provider);

    await supabase
      .from("knowledge_items")
      .delete()
      .eq("project_id", selectedProject)
      .eq("source", provider);

    setDisconnecting(null);
    toast.success(`${provider} disconnected`);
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
  const jiraIntegration = getIntegration("jira");

  const providers = [
    {
      key: "github",
      icon: <Github size={20} />,
      name: "GitHub",
      description: "Sync repo docs, PRs, and folder structure",
      integration: githubIntegration,
      connectedInfo: githubIntegration
        ? `Connected as ${(githubIntegration.config as { github_login?: string }).github_login || "unknown"}`
        : null,
    },
    {
      key: "linear",
      icon: <BarChart3 size={20} />,
      name: "Linear",
      description: "Sync issues, cycles, and roadmap data",
      integration: linearIntegration,
      connectedInfo: linearIntegration
        ? `Connected as ${(linearIntegration.config as { user_name?: string }).user_name || "unknown"}`
        : null,
    },
    {
      key: "jira",
      icon: <Ticket size={20} />,
      name: "Jira",
      description: "Sync Jira issues and export findings as tickets",
      integration: jiraIntegration,
      connectedInfo: jiraIntegration
        ? `Connected to ${(jiraIntegration.config as { site_name?: string }).site_name || "Jira"}`
        : null,
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Integrations</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Connect external services to enrich your Product Brain and export
          findings.
        </p>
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

      {/* Project selector */}
      <div>
        <label className="block text-sm font-medium mb-2">Project</label>
        <div className="flex items-center gap-3">
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="flex-1 rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {selectedProject && (
            <Link
              href={`/dashboard/projects/${selectedProject}/integrations`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:border-foreground/30"
            >
              Manage
              <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </div>

      {/* Integration cards */}
      {providers.map((provider) => (
        <div
          key={provider.key}
          className="rounded-xl border border-border bg-card"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="rounded-lg bg-muted p-2 text-muted-foreground shrink-0">
                {provider.icon}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold">{provider.name}</h3>
                <p className="text-xs text-muted-foreground">
                  {provider.description}
                </p>
              </div>
            </div>
            {provider.integration ? (
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                <span className="flex items-center gap-1.5 text-xs text-green-500">
                  <CheckCircle2 size={12} />
                  Connected
                </span>
                <button
                  onClick={() => disconnectIntegration(provider.key)}
                  disabled={disconnecting === provider.key}
                  className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-destructive hover:border-destructive disabled:opacity-50"
                >
                  {disconnecting === provider.key ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Trash2 size={14} />
                  )}
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  if (selectedProject) {
                    window.location.href = `/api/integrations/${provider.key}/connect?projectId=${selectedProject}`;
                  }
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 self-start sm:self-auto"
              >
                <Plug size={14} />
                Connect
              </button>
            )}
          </div>

          {provider.integration && provider.connectedInfo && (
            <div className="border-t border-border px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <p className="text-sm text-muted-foreground">
                {provider.connectedInfo}
              </p>
              {(provider.integration.config as { last_sync_at?: string })
                .last_sync_at && (
                <span className="text-xs text-muted-foreground">
                  Last sync:{" "}
                  {new Date(
                    (
                      provider.integration.config as {
                        last_sync_at: string;
                      }
                    ).last_sync_at
                  ).toLocaleDateString()}
                </span>
              )}
            </div>
          )}
        </div>
      ))}

      {/* Quick link to per-project management */}
      {selectedProject && (
        <div className="text-center pt-2">
          <Link
            href={`/dashboard/projects/${selectedProject}/integrations`}
            className="text-sm text-primary hover:text-primary/80 underline-offset-4 hover:underline"
          >
            Go to full integration management for this project
          </Link>
        </div>
      )}
    </div>
  );
}
