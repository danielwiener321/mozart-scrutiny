"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Loader2,
  Filter,
  ExternalLink,
} from "lucide-react";

interface Finding {
  id: string;
  severity: string;
  category: string;
  title: string;
  description: string | null;
  page_url: string | null;
  suggested_fix: string | null;
  heuristic: string | null;
  screenshot_url: string | null;
  created_at: string;
}

const severityConfig: Record<string, { color: string; bg: string }> = {
  critical: { color: "text-red-500", bg: "bg-red-500/10" },
  major: { color: "text-orange-500", bg: "bg-orange-500/10" },
  minor: { color: "text-yellow-500", bg: "bg-yellow-500/10" },
  cosmetic: { color: "text-indigo-400", bg: "bg-indigo-500/10" },
};

const categoryLabels: Record<string, string> = {
  functional: "Functional",
  ux: "UX",
  accessibility: "Accessibility",
  performance: "Performance",
  visual: "Visual",
};

export default function FindingsPage() {
  const params = useParams();
  const projectId = params.id as string;
  const [findings, setFindings] = useState<Finding[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: project } = await supabase
        .from("projects")
        .select("name")
        .eq("id", projectId)
        .single();
      setProjectName(project?.name || "");

      // Get all audits for this project
      const { data: audits } = await supabase
        .from("audits")
        .select("id")
        .eq("project_id", projectId);

      if (audits && audits.length > 0) {
        const { data } = await supabase
          .from("findings")
          .select("*")
          .in(
            "audit_id",
            audits.map((a) => a.id)
          )
          .order("created_at", { ascending: false });
        setFindings(data || []);
      }

      setLoading(false);
    }
    load();
  }, [projectId]);

  function toggleExpanded(id: string) {
    const next = new Set(expanded);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setExpanded(next);
  }

  const filtered = findings.filter((f) => {
    if (filterSeverity !== "all" && f.severity !== filterSeverity) return false;
    if (filterCategory !== "all" && f.category !== filterCategory) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft size={14} />
          {projectName || "Back to project"}
        </Link>
        <h1 className="text-2xl font-bold">Findings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {findings.length} issues found across all audits
        </p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-muted-foreground" />
          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className="rounded-lg border border-border bg-input px-3 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="major">Major</option>
            <option value="minor">Minor</option>
            <option value="cosmetic">Cosmetic</option>
          </select>
        </div>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="rounded-lg border border-border bg-input px-3 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="all">All Categories</option>
          <option value="functional">Functional</option>
          <option value="ux">UX</option>
          <option value="accessibility">Accessibility</option>
          <option value="performance">Performance</option>
          <option value="visual">Visual</option>
        </select>
        {(filterSeverity !== "all" || filterCategory !== "all") && (
          <button
            onClick={() => {
              setFilterSeverity("all");
              setFilterCategory("all");
            }}
            className="text-xs text-primary hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="flex items-center gap-4 px-4 py-3 border-b border-border last:border-0"
            >
              <div className="h-4 w-4 rounded bg-muted animate-pulse" />
              <div className="h-5 w-16 rounded-full bg-muted animate-pulse" />
              <div className="h-5 w-20 rounded-full bg-muted animate-pulse" />
              <div className="h-4 flex-1 rounded bg-muted animate-pulse" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
          <AlertTriangle size={40} className="text-muted-foreground mb-4" />
          <h2 className="text-lg font-semibold">
            {findings.length === 0 ? "No findings yet" : "No matching findings"}
          </h2>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            {findings.length === 0
              ? "Run an audit to discover UX issues"
              : "Try adjusting your filters"}
          </p>
          {findings.length === 0 && (
            <Link
              href={`/dashboard/projects/${projectId}`}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Run an Audit
            </Link>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-x-auto">
          {/* Table header */}
          <div className="hidden sm:grid grid-cols-[auto_100px_100px_1fr] gap-4 border-b border-border px-4 py-3 text-xs font-medium text-muted-foreground uppercase min-w-[500px]">
            <div className="w-6" />
            <div>Severity</div>
            <div>Category</div>
            <div>Title</div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-border">
            {filtered.map((finding) => {
              const isExpanded = expanded.has(finding.id);
              const sev = severityConfig[finding.severity] || severityConfig.minor;

              return (
                <div key={finding.id}>
                  <button
                    onClick={() => toggleExpanded(finding.id)}
                    className="flex sm:grid w-full sm:grid-cols-[auto_100px_100px_1fr] gap-2 sm:gap-4 px-4 py-3 text-left hover:bg-accent/50 transition-colors items-center flex-wrap min-w-0"
                  >
                    <div className="w-6 flex items-center justify-center">
                      {isExpanded ? (
                        <ChevronDown size={14} className="text-muted-foreground" />
                      ) : (
                        <ChevronRight size={14} className="text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${sev.bg} ${sev.color}`}
                      >
                        {finding.severity}
                      </span>
                    </div>
                    <div>
                      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {categoryLabels[finding.category] || finding.category}
                      </span>
                    </div>
                    <div className="text-sm font-medium truncate">
                      {finding.title}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border bg-muted/30 px-4 py-4 space-y-4">
                      {finding.description && (
                        <div>
                          <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                            Description
                          </h4>
                          <p className="text-sm">{finding.description}</p>
                        </div>
                      )}

                      {finding.page_url && (
                        <div>
                          <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                            Page
                          </h4>
                          <a
                            href={finding.page_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                          >
                            {finding.page_url}
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      )}

                      {finding.heuristic && (
                        <div>
                          <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                            Heuristic
                          </h4>
                          <p className="text-sm">{finding.heuristic}</p>
                        </div>
                      )}

                      {finding.suggested_fix && (
                        <div>
                          <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                            Suggested Fix
                          </h4>
                          <p className="text-sm">{finding.suggested_fix}</p>
                        </div>
                      )}

                      {finding.screenshot_url && (
                        <div>
                          <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                            Screenshot
                          </h4>
                          <img
                            src={finding.screenshot_url}
                            alt="Finding screenshot"
                            className="rounded-lg border border-border max-w-md"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
