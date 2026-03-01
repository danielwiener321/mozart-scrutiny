"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Loader2,
  Download,
  ChevronDown,
  ChevronRight,
  Eye,
  BarChart3,
  Ticket,
  ImageIcon,
  Radio,
} from "lucide-react";
import { AuditDetailSkeleton } from "@/components/audit-detail-skeleton";

interface Audit {
  id: string;
  status: string;
  score: number | null;
  summary: string | null;
  config: Record<string, unknown>;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

interface Finding {
  id: string;
  severity: string;
  category: string;
  title: string;
  description: string | null;
  page_url: string | null;
  screenshot_url: string | null;
  suggested_fix: string | null;
  heuristic: string | null;
  step_index: number | null;
  journey_id: string | null;
  created_at: string;
}

interface Integration {
  id: string;
  provider: string;
  config: Record<string, unknown>;
}

interface Journey {
  id: string;
  name: string;
  persona: string | null;
  priority: string;
}

interface JourneyStep {
  id: string;
  journey_id: string;
  step_order: number;
  action: string;
  expected_outcome: string | null;
}

const severityConfig: Record<string, { color: string; bg: string }> = {
  critical: { color: "text-red-500", bg: "bg-red-500/10" },
  major: { color: "text-orange-500", bg: "bg-orange-500/10" },
  minor: { color: "text-yellow-500", bg: "bg-yellow-500/10" },
  cosmetic: { color: "text-indigo-400", bg: "bg-indigo-500/10" },
};

const statusConfig: Record<
  string,
  { icon: React.ReactNode; color: string; label: string }
> = {
  completed: {
    icon: <CheckCircle2 size={16} />,
    color: "text-green-500",
    label: "Completed",
  },
  running: {
    icon: <Loader2 size={16} className="animate-spin" />,
    color: "text-blue-500",
    label: "Running",
  },
  failed: {
    icon: <XCircle size={16} />,
    color: "text-red-500",
    label: "Failed",
  },
  pending: {
    icon: <Clock size={16} />,
    color: "text-zinc-400",
    label: "Pending",
  },
  cancelled: {
    icon: <XCircle size={16} />,
    color: "text-zinc-400",
    label: "Cancelled",
  },
};

const categoryLabels: Record<string, string> = {
  functional: "Functional",
  ux: "UX",
  accessibility: "Accessibility",
  performance: "Performance",
  visual: "Visual",
};

export default function AuditDetailPage() {
  const params = useParams();
  const projectId = params.id as string;
  const auditId = params.auditId as string;
  const [audit, setAudit] = useState<Audit | null>(null);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [steps, setSteps] = useState<JourneyStep[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("");
  const [expandedJourneys, setExpandedJourneys] = useState<Set<string>>(
    new Set()
  );
  const [expandedFindings, setExpandedFindings] = useState<Set<string>>(
    new Set()
  );
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [exporting, setExporting] = useState<string | null>(null);
  const [isLive, setIsLive] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const supabase = createClient();

  // Real-time subscription for running audits
  const setupRealtime = useCallback(() => {
    // Clean up existing channel
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    const channel = supabase
      .channel(`audit-${auditId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "audits",
          filter: `id=eq.${auditId}`,
        },
        (payload) => {
          const updated = payload.new as Audit;
          setAudit(updated);
          // Auto-stop when audit finishes
          if (updated.status === "completed" || updated.status === "failed" || updated.status === "cancelled") {
            setIsLive(false);
            if (channelRef.current) {
              supabase.removeChannel(channelRef.current);
              channelRef.current = null;
            }
            if (updated.status === "completed") {
              toast.success("Audit completed!");
              // Reload findings to get final set
              supabase
                .from("findings")
                .select("*")
                .eq("audit_id", auditId)
                .order("created_at")
                .then(({ data }) => {
                  if (data) setFindings(data);
                });
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "findings",
          filter: `audit_id=eq.${auditId}`,
        },
        (payload) => {
          const newFinding = payload.new as Finding;
          setFindings((prev) => {
            if (prev.some((f) => f.id === newFinding.id)) return prev;
            return [...prev, newFinding];
          });
        }
      )
      .subscribe((status) => {
        setIsLive(status === "SUBSCRIBED");
      });

    channelRef.current = channel;
  }, [auditId, supabase]);

  // Start/stop realtime based on audit status
  useEffect(() => {
    if (audit && (audit.status === "running" || audit.status === "pending")) {
      setupRealtime();
    }
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
        setIsLive(false);
      }
    };
  }, [audit?.status, setupRealtime]);

  useEffect(() => {
    async function load() {
      // Load project name
      const { data: project } = await supabase
        .from("projects")
        .select("name")
        .eq("id", projectId)
        .single();
      setProjectName(project?.name || "");

      // Load audit
      const { data: auditData } = await supabase
        .from("audits")
        .select("*")
        .eq("id", auditId)
        .single();
      setAudit(auditData);

      // Load findings for this audit
      const { data: findingsData } = await supabase
        .from("findings")
        .select("*")
        .eq("audit_id", auditId)
        .order("created_at");
      setFindings(findingsData || []);

      // Load journeys for this project
      const { data: journeysData } = await supabase
        .from("journeys")
        .select("id, name, persona, priority")
        .eq("project_id", projectId)
        .order("created_at");
      setJourneys(journeysData || []);

      // Load all steps for these journeys
      if (journeysData && journeysData.length > 0) {
        const { data: stepsData } = await supabase
          .from("journey_steps")
          .select("*")
          .in(
            "journey_id",
            journeysData.map((j) => j.id)
          )
          .order("step_order");
        setSteps(stepsData || []);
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
  }, [projectId, auditId]);

  function toggleJourney(id: string) {
    const next = new Set(expandedJourneys);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedJourneys(next);
  }

  function toggleFinding(id: string) {
    const next = new Set(expandedFindings);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedFindings(next);
  }

  function getScoreColor(score: number) {
    if (score >= 80) return "text-green-500";
    if (score >= 60) return "text-yellow-500";
    if (score >= 40) return "text-orange-500";
    return "text-red-500";
  }

  const hasLinear = integrations.some((i) => i.provider === "linear");
  const hasJira = integrations.some((i) => i.provider === "jira");

  async function exportToIntegration(target: "linear" | "jira") {
    if (findings.length === 0) {
      toast.error("No findings to export");
      return;
    }
    setExporting(target);
    try {
      const res = await fetch("/api/findings/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auditId,
          projectId,
          target,
          findingIds: findings.map((f) => f.id),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Exported ${data.exported} findings to ${target === "jira" ? "Jira" : "Linear"}${data.failed > 0 ? ` (${data.failed} failed)` : ""}`);
      } else {
        toast.error(data.error || "Export failed");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Export request failed";
      toast.error(msg);
    }
    setExporting(null);
  }

  if (loading) {
    return <AuditDetailSkeleton />;
  }

  if (!audit) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Audit not found.</p>
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="text-primary text-sm hover:underline mt-2 inline-block"
        >
          Back to project
        </Link>
      </div>
    );
  }

  const status = statusConfig[audit.status] || statusConfig.pending;
  const severityCounts: Record<string, number> = {};
  for (const f of findings) {
    severityCounts[f.severity] = (severityCounts[f.severity] || 0) + 1;
  }

  // Group findings by journey
  const findingsByJourney: Record<string, Finding[]> = {};
  for (const f of findings) {
    const key = f.journey_id || "uncategorized";
    if (!findingsByJourney[key]) findingsByJourney[key] = [];
    findingsByJourney[key].push(f);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft size={14} />
          {projectName || "Back to project"}
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Audit Results</h1>
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              <span className={`flex items-center gap-1.5 text-sm ${status.color}`}>
                {status.icon}
                {status.label}
              </span>
              {isLive && audit.status === "running" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-2.5 py-0.5 text-xs font-medium text-green-500">
                  <Radio size={10} className="animate-pulse" />
                  Live
                </span>
              )}
              {audit.started_at && (
                <span className="text-xs text-muted-foreground">
                  {new Date(audit.started_at).toLocaleDateString()} at{" "}
                  {new Date(audit.started_at).toLocaleTimeString()}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={`/api/reports/${auditId}/pdf`}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Download size={14} />
              <span className="hidden sm:inline">PDF Report</span>
              <span className="sm:hidden">PDF</span>
            </a>
            <a
              href={`/api/findings/export?auditId=${auditId}`}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent transition-colors"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Export CSV</span>
              <span className="sm:hidden">CSV</span>
            </a>
            {hasLinear && (
              <button
                onClick={() => exportToIntegration("linear")}
                disabled={exporting !== null || findings.length === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent transition-colors disabled:opacity-50"
              >
                {exporting === "linear" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <BarChart3 size={14} />
                )}
                <span className="hidden sm:inline">Export to Linear</span>
                <span className="sm:hidden">Linear</span>
              </button>
            )}
            {hasJira && (
              <button
                onClick={() => exportToIntegration("jira")}
                disabled={exporting !== null || findings.length === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent transition-colors disabled:opacity-50"
              >
                {exporting === "jira" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Ticket size={14} />
                )}
                <span className="hidden sm:inline">Export to Jira</span>
                <span className="sm:hidden">Jira</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Score + summary */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
            UX Score
          </p>
          <p
            className={`text-3xl font-bold ${
              audit.score !== null ? getScoreColor(audit.score) : "text-zinc-400"
            }`}
          >
            {audit.score !== null ? audit.score : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
            Total Findings
          </p>
          <p className="text-3xl font-bold">{findings.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
            Critical
          </p>
          <p className="text-3xl font-bold text-red-500">
            {severityCounts.critical || 0}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
            Major
          </p>
          <p className="text-3xl font-bold text-orange-500">
            {severityCounts.major || 0}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
            Minor
          </p>
          <p className="text-3xl font-bold text-yellow-500">
            {severityCounts.minor || 0}
          </p>
        </div>
      </div>

      {/* Live progress indicator when running */}
      {(audit.status === "running" || audit.status === "pending") && (
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Loader2 size={16} className="animate-spin text-blue-500" />
              <span className="text-sm font-medium text-blue-500">
                Audit in progress
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              {findings.length} finding{findings.length !== 1 ? "s" : ""} found so far
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-blue-500 animate-pulse" style={{ width: "100%" }} />
          </div>
        </div>
      )}

      {audit.summary && (
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm">{audit.summary}</p>
        </div>
      )}

      {/* Journey-by-journey timeline */}
      <div>
        <h2 className="text-lg font-semibold mb-4">Step-by-Step Audit Timeline</h2>

        {journeys.length === 0 ? (
          <p className="text-sm text-muted-foreground">No journeys found.</p>
        ) : (
          <div className="space-y-3">
            {journeys.map((journey) => {
              const journeySteps = steps.filter(
                (s) => s.journey_id === journey.id
              );
              const journeyFindings = findingsByJourney[journey.id] || [];
              const isExpanded = expandedJourneys.has(journey.id);

              return (
                <div
                  key={journey.id}
                  className="rounded-xl border border-border bg-card overflow-hidden"
                >
                  <button
                    onClick={() => toggleJourney(journey.id)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {isExpanded ? (
                        <ChevronDown
                          size={16}
                          className="text-muted-foreground"
                        />
                      ) : (
                        <ChevronRight
                          size={16}
                          className="text-muted-foreground"
                        />
                      )}
                      <div>
                        <p className="text-sm font-semibold">{journey.name}</p>
                        {journey.persona && (
                          <p className="text-xs text-muted-foreground">
                            Persona: {journey.persona}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground">
                        {journeySteps.length} steps
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {journeyFindings.length} findings
                      </span>
                      {journeyFindings.some(
                        (f) => f.severity === "critical"
                      ) && (
                        <AlertTriangle
                          size={14}
                          className="text-red-500"
                        />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border">
                      {journeySteps.length === 0 ? (
                        <p className="px-5 py-4 text-sm text-muted-foreground">
                          No steps defined for this journey.
                        </p>
                      ) : (
                        <div className="divide-y divide-border">
                          {journeySteps.map((step) => {
                            const stepFindings = journeyFindings.filter(
                              (f) => f.step_index === step.step_order
                            );

                            return (
                              <div key={step.id} className="px-5 py-4">
                                {/* Step header */}
                                <div className="flex items-start gap-3">
                                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                                    {step.step_order}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium">
                                      {step.action}
                                    </p>
                                    {step.expected_outcome && (
                                      <p className="text-xs text-muted-foreground mt-0.5">
                                        Expected: {step.expected_outcome}
                                      </p>
                                    )}

                                    {/* Step findings */}
                                    {stepFindings.length > 0 && (
                                      <div className="mt-3 space-y-2">
                                        {stepFindings.map((finding) => {
                                          const sev =
                                            severityConfig[finding.severity] ||
                                            severityConfig.minor;
                                          const isFindingExpanded =
                                            expandedFindings.has(finding.id);

                                          return (
                                            <div
                                              key={finding.id}
                                              className="rounded-lg border border-border bg-muted/30"
                                            >
                                              <button
                                                onClick={() =>
                                                  toggleFinding(finding.id)
                                                }
                                                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent/30 transition-colors rounded-lg"
                                              >
                                                <span
                                                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${sev.bg} ${sev.color}`}
                                                >
                                                  {finding.severity}
                                                </span>
                                                <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                                  {categoryLabels[
                                                    finding.category
                                                  ] || finding.category}
                                                </span>
                                                <span className="text-sm truncate flex-1">
                                                  {finding.title}
                                                </span>
                                                <Eye
                                                  size={12}
                                                  className="text-muted-foreground shrink-0"
                                                />
                                              </button>

                                              {isFindingExpanded && (
                                                <div className="border-t border-border px-3 py-3 space-y-3">
                                                  {finding.description && (
                                                    <div>
                                                      <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                                                        Description
                                                      </h4>
                                                      <p className="text-sm">
                                                        {finding.description}
                                                      </p>
                                                    </div>
                                                  )}
                                                  {finding.page_url && (
                                                    <div>
                                                      <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                                                        Page
                                                      </h4>
                                                      <p className="text-sm text-primary">
                                                        {finding.page_url}
                                                      </p>
                                                    </div>
                                                  )}
                                                  {finding.heuristic && (
                                                    <div>
                                                      <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                                                        Heuristic
                                                      </h4>
                                                      <p className="text-sm">
                                                        {finding.heuristic}
                                                      </p>
                                                    </div>
                                                  )}
                                                  {finding.suggested_fix && (
                                                    <div>
                                                      <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                                                        Suggested Fix
                                                      </h4>
                                                      <p className="text-sm">
                                                        {finding.suggested_fix}
                                                      </p>
                                                    </div>
                                                  )}
                                                  {finding.screenshot_url && (
                                                    <div>
                                                      <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1 flex items-center gap-1">
                                                        <ImageIcon size={12} />
                                                        Screenshot
                                                      </h4>
                                                      <img
                                                        src={finding.screenshot_url}
                                                        alt={`Screenshot for: ${finding.title}`}
                                                        className="rounded-lg border border-border w-full sm:max-w-md mt-1"
                                                      />
                                                    </div>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}

                                    {stepFindings.length === 0 && (
                                      <p className="mt-2 flex items-center gap-1.5 text-xs text-green-500">
                                        <CheckCircle2 size={12} />
                                        No issues found
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
