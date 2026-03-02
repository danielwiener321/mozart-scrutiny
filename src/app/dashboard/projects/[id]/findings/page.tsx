"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Loader2,
  Filter,
  ExternalLink,
  Upload,
  Github,
  BarChart3,
  Ticket,
  Download,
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
  exported_to: unknown[] | null;
  created_at: string;
  journey_id: string | null;
  step_index: number | null;
}

interface Integration {
  id: string;
  provider: string;
  config: Record<string, unknown>;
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
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [selectedFindings, setSelectedFindings] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState<string | null>(null);
  const [journeyMap, setJourneyMap] = useState<Record<string, string>>({});
  const [stepMap, setStepMap] = useState<Record<string, Record<number, string>>>({});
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

        // Build journey name map for CSV export
        const journeyIds = [...new Set((data || []).map((f) => f.journey_id).filter(Boolean))];
        if (journeyIds.length > 0) {
          const { data: journeys } = await supabase
            .from("journeys")
            .select("id, name")
            .in("id", journeyIds);
          const jMap: Record<string, string> = {};
          for (const j of journeys || []) {
            jMap[j.id] = j.name;
          }
          setJourneyMap(jMap);

          // Build step action map
          const { data: steps } = await supabase
            .from("journey_steps")
            .select("journey_id, step_order, action")
            .in("journey_id", journeyIds);
          const sMap: Record<string, Record<number, string>> = {};
          for (const s of steps || []) {
            if (!sMap[s.journey_id]) sMap[s.journey_id] = {};
            sMap[s.journey_id][s.step_order] = s.action;
          }
          setStepMap(sMap);
        }
      }

      // Load integrations for export buttons
      const { data: integrationsData } = await supabase
        .from("integrations")
        .select("id, provider, config")
        .eq("project_id", projectId);
      setIntegrations(integrationsData || []);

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

  function toggleSelected(id: string) {
    const next = new Set(selectedFindings);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedFindings(next);
  }

  function selectAll() {
    if (selectedFindings.size === filtered.length) {
      setSelectedFindings(new Set());
    } else {
      setSelectedFindings(new Set(filtered.map((f) => f.id)));
    }
  }

  async function exportToIntegration(target: "linear" | "jira") {
    const ids = selectedFindings.size > 0
      ? Array.from(selectedFindings)
      : filtered.map((f) => f.id);

    if (ids.length === 0) {
      toast.error("No findings to export");
      return;
    }

    setExporting(target);
    try {
      const res = await fetch("/api/findings/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          target,
          findingIds: ids,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Exported ${data.exported} findings to ${target === "jira" ? "Jira" : "Linear"}${data.failed > 0 ? ` (${data.failed} failed)` : ""}`);
        setSelectedFindings(new Set());
      } else {
        toast.error(data.error || "Export failed");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Export request failed";
      toast.error(msg);
    }
    setExporting(null);
  }

  function exportCSV() {
    const rows = filtered.map((f) => ({
      severity: f.severity,
      category: f.category,
      title: f.title,
      description: f.description || "",
      page_url: f.page_url || "",
      heuristic: f.heuristic || "",
      recommendation: f.suggested_fix || "",
      journey_name: f.journey_id ? journeyMap[f.journey_id] || "" : "",
      step_action: f.journey_id && f.step_index != null
        ? stepMap[f.journey_id]?.[f.step_index] || ""
        : "",
    }));

    const headers = ["severity", "category", "title", "description", "page_url", "heuristic", "recommendation", "journey_name", "step_action"];
    const csvContent = [
      headers.join(","),
      ...rows.map((row) =>
        headers
          .map((h) => {
            const val = String(row[h as keyof typeof row]).replace(/"/g, '""');
            return `"${val}"`;
          })
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = projectName.replace(/[^a-zA-Z0-9]/g, "-").toLowerCase() || "project";
    const date = new Date().toISOString().split("T")[0];
    link.href = url;
    link.download = `scrutiny-findings-${safeName}-${date}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} findings to CSV`);
  }

  const hasLinear = integrations.some((i) => i.provider === "linear");
  const hasJira = integrations.some((i) => i.provider === "jira");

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
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-2 flex-wrap">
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

        {/* Export buttons */}
        <div className="sm:ml-auto flex items-center gap-2 flex-wrap">
          {filtered.length > 0 && (
            <button
              onClick={exportCSV}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent"
            >
              <Download size={14} />
              Export CSV
            </button>
          )}
          {hasLinear && (
            <button
              onClick={() => exportToIntegration("linear")}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
            >
              {exporting === "linear" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <BarChart3 size={14} />
              )}
              <span className="hidden sm:inline">Export to</span> Linear
              {selectedFindings.size > 0 && ` (${selectedFindings.size})`}
            </button>
          )}
          {hasJira && (
            <button
              onClick={() => exportToIntegration("jira")}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
            >
              {exporting === "jira" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Ticket size={14} />
              )}
              <span className="hidden sm:inline">Export to</span> Jira
              {selectedFindings.size > 0 && ` (${selectedFindings.size})`}
            </button>
          )}
        </div>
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
          <div className="hidden sm:grid grid-cols-[auto_auto_100px_100px_1fr] gap-4 border-b border-border px-4 py-3 text-xs font-medium text-muted-foreground uppercase min-w-[500px]">
            {(hasLinear || hasJira) && (
              <div className="w-5 flex items-center">
                <input
                  type="checkbox"
                  checked={selectedFindings.size === filtered.length && filtered.length > 0}
                  onChange={selectAll}
                  className="rounded border-border"
                />
              </div>
            )}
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
                  <div
                    className="flex items-start sm:items-center gap-2 sm:gap-4 px-4 py-3 text-left hover:bg-accent/50 transition-colors cursor-pointer sm:grid sm:grid-cols-[auto_auto_100px_100px_1fr] min-w-0"
                    onClick={() => toggleExpanded(finding.id)}
                  >
                    {(hasLinear || hasJira) && (
                      <div className="w-5 flex items-center pt-0.5 sm:pt-0" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedFindings.has(finding.id)}
                          onChange={() => toggleSelected(finding.id)}
                          className="rounded border-border"
                        />
                      </div>
                    )}
                    <div className="w-6 flex items-center justify-center pt-0.5 sm:pt-0 shrink-0">
                      {isExpanded ? (
                        <ChevronDown size={14} className="text-muted-foreground" />
                      ) : (
                        <ChevronRight size={14} className="text-muted-foreground" />
                      )}
                    </div>
                    {/* Mobile: stacked layout, Desktop: grid columns */}
                    <div className="flex flex-col gap-1.5 sm:contents min-w-0 flex-1">
                      <div className="text-sm font-medium sm:order-last">
                        {finding.title}
                      </div>
                      <div className="flex items-center gap-2 sm:contents">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${sev.bg} ${sev.color}`}
                        >
                          {finding.severity}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                          {categoryLabels[finding.category] || finding.category}
                        </span>
                      </div>
                    </div>
                  </div>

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
                            className="rounded-lg border border-border w-full sm:max-w-md"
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
