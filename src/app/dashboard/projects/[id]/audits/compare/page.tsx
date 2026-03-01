"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";

interface Audit {
  id: string;
  score: number | null;
  summary: string | null;
  status: string;
  created_at: string;
}

interface Finding {
  id: string;
  audit_id: string;
  severity: string;
  category: string;
  title: string;
  description: string | null;
  page_url: string | null;
}

const severityConfig: Record<string, { color: string; bg: string }> = {
  critical: { color: "text-red-500", bg: "bg-red-500/10" },
  major: { color: "text-orange-500", bg: "bg-orange-500/10" },
  minor: { color: "text-yellow-500", bg: "bg-yellow-500/10" },
  cosmetic: { color: "text-indigo-400", bg: "bg-indigo-500/10" },
};

export default function AuditComparePage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = params.id as string;
  const auditAId = searchParams.get("a");
  const auditBId = searchParams.get("b");

  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("");
  const [auditA, setAuditA] = useState<Audit | null>(null);
  const [auditB, setAuditB] = useState<Audit | null>(null);
  const [findingsA, setFindingsA] = useState<Finding[]>([]);
  const [findingsB, setFindingsB] = useState<Finding[]>([]);

  // For selection if no query params
  const [allAudits, setAllAudits] = useState<Audit[]>([]);
  const [selectedA, setSelectedA] = useState(auditAId || "");
  const [selectedB, setSelectedB] = useState(auditBId || "");

  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: project } = await supabase
        .from("projects")
        .select("name")
        .eq("id", projectId)
        .single();
      setProjectName(project?.name || "");

      const { data: audits } = await supabase
        .from("audits")
        .select("id, score, summary, status, created_at")
        .eq("project_id", projectId)
        .eq("status", "completed")
        .order("created_at", { ascending: false });
      setAllAudits(audits || []);

      if (auditAId && auditBId) {
        await loadComparison(auditAId, auditBId);
      }
      setLoading(false);
    }
    load();
  }, [projectId]);

  async function loadComparison(aId: string, bId: string) {
    const [{ data: a }, { data: b }, { data: fA }, { data: fB }] =
      await Promise.all([
        supabase.from("audits").select("*").eq("id", aId).single(),
        supabase.from("audits").select("*").eq("id", bId).single(),
        supabase
          .from("findings")
          .select("id, audit_id, severity, category, title, description, page_url")
          .eq("audit_id", aId),
        supabase
          .from("findings")
          .select("id, audit_id, severity, category, title, description, page_url")
          .eq("audit_id", bId),
      ]);

    setAuditA(a);
    setAuditB(b);
    setFindingsA(fA || []);
    setFindingsB(fB || []);
  }

  async function handleCompare() {
    if (!selectedA || !selectedB || selectedA === selectedB) return;
    setLoading(true);
    await loadComparison(selectedA, selectedB);
    setLoading(false);
  }

  // Categorize findings
  function categorizeDiff() {
    const titlesA = new Set(findingsA.map((f) => f.title));
    const titlesB = new Set(findingsB.map((f) => f.title));

    const fixed = findingsA.filter((f) => !titlesB.has(f.title)); // in A but not B
    const newIssues = findingsB.filter((f) => !titlesA.has(f.title)); // in B but not A
    const recurring = findingsB.filter((f) => titlesA.has(f.title)); // in both

    return { fixed, newIssues, recurring };
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const hasComparison = auditA && auditB;
  const diff = hasComparison ? categorizeDiff() : null;
  const scoreChange =
    auditA?.score != null && auditB?.score != null
      ? auditB.score - auditA.score
      : null;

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
        <h1 className="text-2xl font-bold">Compare Audits</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Compare two audits to see what changed
        </p>
      </div>

      {/* Audit selector */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 rounded-xl border border-border bg-card p-5">
        <div className="flex-1 w-full">
          <label className="text-xs font-medium text-muted-foreground uppercase mb-1.5 block">
            Baseline Audit (older)
          </label>
          <select
            value={selectedA}
            onChange={(e) => setSelectedA(e.target.value)}
            className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="">Select audit...</option>
            {allAudits.map((a) => (
              <option key={a.id} value={a.id}>
                {new Date(a.created_at).toLocaleDateString()} - Score:{" "}
                {a.score ?? "N/A"}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1 w-full">
          <label className="text-xs font-medium text-muted-foreground uppercase mb-1.5 block">
            Current Audit (newer)
          </label>
          <select
            value={selectedB}
            onChange={(e) => setSelectedB(e.target.value)}
            className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="">Select audit...</option>
            {allAudits.map((a) => (
              <option key={a.id} value={a.id}>
                {new Date(a.created_at).toLocaleDateString()} - Score:{" "}
                {a.score ?? "N/A"}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={handleCompare}
          disabled={!selectedA || !selectedB || selectedA === selectedB}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 shrink-0"
        >
          Compare
        </button>
      </div>

      {hasComparison && diff && (
        <>
          {/* Score comparison */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-5 text-center">
              <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
                Baseline Score
              </p>
              <p className="text-3xl font-bold">
                {auditA.score ?? "N/A"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {new Date(auditA.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 text-center">
              <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
                Score Change
              </p>
              {scoreChange !== null ? (
                <div className="flex items-center justify-center gap-2">
                  <p
                    className={`text-3xl font-bold ${
                      scoreChange > 0
                        ? "text-green-500"
                        : scoreChange < 0
                          ? "text-red-500"
                          : "text-zinc-400"
                    }`}
                  >
                    {scoreChange > 0 ? "+" : ""}
                    {scoreChange}
                  </p>
                  {scoreChange > 0 ? (
                    <ArrowUpRight size={20} className="text-green-500" />
                  ) : scoreChange < 0 ? (
                    <ArrowDownRight size={20} className="text-red-500" />
                  ) : (
                    <Minus size={20} className="text-zinc-400" />
                  )}
                </div>
              ) : (
                <p className="text-3xl font-bold text-zinc-400">—</p>
              )}
            </div>
            <div className="rounded-xl border border-border bg-card p-5 text-center">
              <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
                Current Score
              </p>
              <p className="text-3xl font-bold">
                {auditB.score ?? "N/A"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {new Date(auditB.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Summary cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-green-500/30 bg-green-500/5 p-5">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 size={16} className="text-green-500" />
                <p className="text-sm font-semibold text-green-500">
                  Fixed Issues
                </p>
              </div>
              <p className="text-2xl font-bold">{diff.fixed.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Issues resolved since baseline
              </p>
            </div>
            <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-5">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle size={16} className="text-red-500" />
                <p className="text-sm font-semibold text-red-500">New Issues</p>
              </div>
              <p className="text-2xl font-bold">{diff.newIssues.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                New issues found
              </p>
            </div>
            <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-5">
              <div className="flex items-center gap-2 mb-2">
                <RotateCcw size={16} className="text-yellow-500" />
                <p className="text-sm font-semibold text-yellow-500">
                  Recurring
                </p>
              </div>
              <p className="text-2xl font-bold">{diff.recurring.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Still present from baseline
              </p>
            </div>
          </div>

          {/* Fixed issues */}
          {diff.fixed.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-green-500" />
                Fixed Issues ({diff.fixed.length})
              </h2>
              <div className="space-y-2">
                {diff.fixed.map((f) => (
                  <FindingRow key={f.id} finding={f} variant="fixed" />
                ))}
              </div>
            </div>
          )}

          {/* New issues */}
          {diff.newIssues.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <AlertTriangle size={16} className="text-red-500" />
                New Issues ({diff.newIssues.length})
              </h2>
              <div className="space-y-2">
                {diff.newIssues.map((f) => (
                  <FindingRow key={f.id} finding={f} variant="new" />
                ))}
              </div>
            </div>
          )}

          {/* Recurring issues */}
          {diff.recurring.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <RotateCcw size={16} className="text-yellow-500" />
                Recurring Issues ({diff.recurring.length})
              </h2>
              <div className="space-y-2">
                {diff.recurring.map((f) => (
                  <FindingRow key={f.id} finding={f} variant="recurring" />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {!hasComparison && !loading && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
          <RotateCcw size={40} className="text-muted-foreground mb-4" />
          <h2 className="text-lg font-semibold">Select two audits to compare</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Choose a baseline and current audit above to see what changed
          </p>
        </div>
      )}
    </div>
  );
}

function FindingRow({
  finding,
  variant,
}: {
  finding: Finding;
  variant: "fixed" | "new" | "recurring";
}) {
  const sev = severityConfig[finding.severity] || severityConfig.minor;
  const borderColor =
    variant === "fixed"
      ? "border-green-500/20"
      : variant === "new"
        ? "border-red-500/20"
        : "border-yellow-500/20";

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 rounded-lg border ${borderColor} bg-card px-4 py-3`}
    >
      <div className="flex items-center gap-2 shrink-0">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${sev.bg} ${sev.color}`}
        >
          {finding.severity}
        </span>
        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
          {finding.category}
        </span>
      </div>
      <span className="text-sm flex-1 truncate">{finding.title}</span>
      {variant === "fixed" && (
        <CheckCircle2 size={14} className="text-green-500 shrink-0 hidden sm:block" />
      )}
      {variant === "new" && (
        <AlertTriangle size={14} className="text-red-500 shrink-0 hidden sm:block" />
      )}
      {variant === "recurring" && (
        <RotateCcw size={14} className="text-yellow-500 shrink-0 hidden sm:block" />
      )}
    </div>
  );
}
