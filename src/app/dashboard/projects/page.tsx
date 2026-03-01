"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Plus, Globe, Calendar, ArrowRight, FolderKanban, Search, AlertTriangle } from "lucide-react";

interface Project {
  id: string;
  name: string;
  url: string | null;
  description: string | null;
  created_at: string;
  lastAuditScore?: number | null;
  findingCount?: number;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });

      if (data) {
        // Enrich with latest audit score and finding count
        const enriched = await Promise.all(
          data.map(async (p) => {
            const { data: latestAudit } = await supabase
              .from("audits")
              .select("score")
              .eq("project_id", p.id)
              .eq("status", "completed")
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();

            const { data: audits } = await supabase
              .from("audits")
              .select("id")
              .eq("project_id", p.id);

            let findingCount = 0;
            if (audits && audits.length > 0) {
              const { count } = await supabase
                .from("findings")
                .select("id", { count: "exact", head: true })
                .in("audit_id", audits.map((a) => a.id));
              findingCount = count || 0;
            }

            return {
              ...p,
              lastAuditScore: latestAudit?.score ?? null,
              findingCount,
            };
          })
        );
        setProjects(enriched);
      } else {
        setProjects([]);
      }
      setLoading(false);
    }
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your products and websites
          </p>
        </div>
        <Link
          href="/dashboard/projects/new"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus size={16} />
          New Project
        </Link>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-xl border border-border bg-card"
            />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
          <FolderKanban size={40} className="text-muted-foreground mb-4" />
          <h2 className="text-lg font-semibold">No projects yet</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Create your first project to start auditing
          </p>
          <Link
            href="/dashboard/projects/new"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus size={16} />
            New Project
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/dashboard/projects/${project.id}`}
              className="group rounded-xl border border-border bg-card p-5 hover:border-primary/50 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="rounded-lg bg-primary/10 p-2">
                  <FolderKanban size={20} className="text-primary" />
                </div>
                <ArrowRight
                  size={16}
                  className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                />
              </div>
              <h3 className="mt-3 text-sm font-semibold">{project.name}</h3>
              {project.url && (
                <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Globe size={12} />
                  <span className="truncate">{project.url}</span>
                </div>
              )}
              {project.description && (
                <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
                  {project.description}
                </p>
              )}
              <div className="mt-3 flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Calendar size={12} />
                  {new Date(project.created_at).toLocaleDateString()}
                </div>
                {project.lastAuditScore !== null && project.lastAuditScore !== undefined && (
                  <div className={`flex items-center gap-1 text-xs font-semibold ${
                    project.lastAuditScore >= 80
                      ? "text-green-500"
                      : project.lastAuditScore >= 60
                        ? "text-yellow-500"
                        : "text-red-500"
                  }`}>
                    <Search size={12} />
                    {project.lastAuditScore}/100
                  </div>
                )}
                {(project.findingCount ?? 0) > 0 && (
                  <div className="flex items-center gap-1 text-xs text-orange-500">
                    <AlertTriangle size={12} />
                    {project.findingCount} findings
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
