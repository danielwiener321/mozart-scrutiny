"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Plus,
  Search,
  AlertTriangle,
  ArrowRight,
  FolderKanban,
  Settings,
  Globe,
  Loader2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { DashboardSkeleton } from "@/components/dashboard-skeleton";
import { Skeleton } from "@/components/skeleton";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  LineChart,
  Line,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";

const severityData = [
  { name: "Critical", count: 0, color: "#ef4444" },
  { name: "Major", count: 0, color: "#f97316" },
  { name: "Minor", count: 0, color: "#eab308" },
  { name: "Cosmetic", count: 0, color: "#6366f1" },
];

const tooltipStyle = {
  background: "#18181b",
  border: "1px solid #27272a",
  borderRadius: "8px",
  color: "#fafafa",
};

export default function DashboardHome() {
  const [stats, setStats] = useState({
    projects: 0,
    audits: 0,
    findings: 0,
    avgScore: 0,
  });
  const [recentAudits, setRecentAudits] = useState<
    { id: string; project_name: string; project_id: string; score: number | null; status: string; created_at: string }[]
  >([]);
  const [chartData, setChartData] = useState(severityData);
  const [scoreTrend, setScoreTrend] = useState<
    { date: string; score: number }[]
  >([]);
  const [auditsOverTime, setAuditsOverTime] = useState<
    { month: string; count: number }[]
  >([]);
  const [categoryData, setCategoryData] = useState<
    { category: string; count: number; fullMark: number }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [auditUrl, setAuditUrl] = useState("");
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [pipelineStage, setPipelineStage] = useState("");
  const [pipelineDetail, setPipelineDetail] = useState("");
  const [pipelineError, setPipelineError] = useState("");
  const [pipelineResult, setPipelineResult] = useState<{
    projectId: string;
    auditId: string;
    score: number;
    findingsCount: number;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const router = useRouter();
  const supabase = createClient();

  const runPipeline = useCallback(async () => {
    let urlToAudit = auditUrl.trim();
    if (!urlToAudit) return;

    // Auto-add https:// if missing
    if (!/^https?:\/\//i.test(urlToAudit)) {
      urlToAudit = "https://" + urlToAudit;
    }

    try {
      new URL(urlToAudit);
    } catch {
      setPipelineError("Please enter a valid URL");
      return;
    }

    setPipelineRunning(true);
    setPipelineStage("starting");
    setPipelineDetail("Connecting...");
    setPipelineError("");
    setPipelineResult(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlToAudit }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Pipeline failed");
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response stream");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        let eventType = "";
        for (const line of lines) {
          if (line.startsWith("event: ")) {
            eventType = line.slice(7);
          } else if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (eventType === "progress") {
                setPipelineStage(data.stage || "");
                setPipelineDetail(data.detail || "");
              } else if (eventType === "complete") {
                setPipelineResult(data);
                setPipelineStage("complete");
                setPipelineDetail(`Score: ${data.score}/100 with ${data.findingsCount} findings`);
              } else if (eventType === "error") {
                throw new Error(data.message || "Pipeline failed");
              }
            } catch (e) {
              if (e instanceof SyntaxError) continue;
              throw e;
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setPipelineError((err as Error).message);
        setPipelineStage("");
      }
    } finally {
      setPipelineRunning(false);
      abortRef.current = null;
    }
  }, [auditUrl]);

  useEffect(() => {
    async function loadDashboard() {
      const { data: projects } = await supabase
        .from("projects")
        .select("id", { count: "exact" });

      const { data: audits, count: auditCount } = await supabase
        .from("audits")
        .select("id, score, status, created_at, project_id", { count: "exact" })
        .order("created_at", { ascending: false })
        .limit(20);

      const { count: findingCount } = await supabase
        .from("findings")
        .select("id", { count: "exact", head: true });

      // Get severity distribution
      const { data: allFindings } = await supabase
        .from("findings")
        .select("severity, category");

      const sevCounts: Record<string, number> = { critical: 0, major: 0, minor: 0, cosmetic: 0 };
      const catCounts: Record<string, number> = {};
      for (const f of allFindings || []) {
        sevCounts[f.severity] = (sevCounts[f.severity] || 0) + 1;
        catCounts[f.category] = (catCounts[f.category] || 0) + 1;
      }

      // Use only the most recent completed audit per project for health score
      // This avoids stale 0-score audits (pre-calibration) dragging down the average
      const latestScoreByProject = new Map<string, number>();
      for (const a of (audits || [])) {
        if (a.score !== null && a.status === 'completed' && !latestScoreByProject.has(a.project_id)) {
          latestScoreByProject.set(a.project_id, a.score as number);
        }
      }
      const scores = Array.from(latestScoreByProject.values());
      const avgScore = scores.length
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : 0;

      setStats({
        projects: projects?.length || 0,
        audits: auditCount || 0,
        findings: findingCount || 0,
        avgScore,
      });

      // Map audits to include project name
      if (audits) {
        const projectIds = [...new Set(audits.map((a) => a.project_id))];
        const { data: projectData } = await supabase
          .from("projects")
          .select("id, name")
          .in("id", projectIds);
        const projectMap = new Map(
          (projectData || []).map((p) => [p.id, p.name])
        );
        setRecentAudits(
          audits.slice(0, 5).map((a) => ({
            id: a.id,
            project_name: projectMap.get(a.project_id) || "Unknown",
            project_id: a.project_id,
            score: a.score,
            status: a.status,
            created_at: a.created_at,
          }))
        );

        // Score trend (all audits with scores, ascending by date)
        const scored = audits
          .filter((a) => a.score !== null)
          .reverse();
        setScoreTrend(
          scored.map((a) => ({
            date: new Date(a.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }),
            score: a.score as number,
          }))
        );

        // Audits over time (group by month)
        const monthMap: Record<string, number> = {};
        for (const a of audits) {
          const month = new Date(a.created_at).toLocaleDateString("en-US", {
            month: "short",
            year: "2-digit",
          });
          monthMap[month] = (monthMap[month] || 0) + 1;
        }
        setAuditsOverTime(
          Object.entries(monthMap)
            .reverse()
            .map(([month, count]) => ({ month, count }))
        );
      }

      setChartData([
        { name: "Critical", count: sevCounts.critical, color: "#ef4444" },
        { name: "Major", count: sevCounts.major, color: "#f97316" },
        { name: "Minor", count: sevCounts.minor, color: "#eab308" },
        { name: "Cosmetic", count: sevCounts.cosmetic, color: "#6366f1" },
      ]);

      const categoryLabels: Record<string, string> = {
        functional: "Functional",
        ux: "UX",
        accessibility: "A11y",
        performance: "Perf",
        visual: "Visual",
      };
      const maxCat = Math.max(...Object.values(catCounts), 1);
      setCategoryData(
        Object.entries(catCounts).map(([cat, count]) => ({
          category: categoryLabels[cat] || cat,
          count,
          fullMark: maxCat,
        }))
      );

      setLoading(false);
    }

    loadDashboard();
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Your UX audit overview
        </p>
      </div>

      {/* URL Input — One-Step Audit */}
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-2 mb-3">
          <Globe size={18} className="text-primary" />
          <h2 className="text-sm font-semibold">Quick Audit</h2>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!pipelineRunning) runPipeline();
          }}
          className="flex gap-3"
        >
          <input
            type="text"
            value={auditUrl}
            onChange={(e) => setAuditUrl(e.target.value)}
            placeholder="Enter a URL to audit (e.g. https://example.com)"
            disabled={pipelineRunning}
            className="flex-1 rounded-lg border border-border bg-background px-4 py-2.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={pipelineRunning || !auditUrl.trim()}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2 shrink-0"
          >
            {pipelineRunning ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Search size={16} />
                Audit
              </>
            )}
          </button>
        </form>

        {/* Pipeline Progress */}
        {pipelineStage && !pipelineError && (
          <div className="mt-4">
            <div className="flex items-center gap-3">
              {pipelineStage === "complete" ? (
                <CheckCircle2 size={16} className="text-green-500 shrink-0" />
              ) : (
                <Loader2 size={16} className="animate-spin text-primary shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium capitalize">{pipelineStage}</p>
                <p className="text-xs text-muted-foreground truncate">{pipelineDetail}</p>
              </div>
            </div>
            {/* Stage progress bar */}
            <div className="mt-3 flex gap-1">
              {["setup", "crawling", "analyzing", "journeys", "auditing", "complete"].map((stage) => {
                const stages = ["setup", "crawling", "analyzing", "journeys", "auditing", "complete"];
                const currentIdx = stages.indexOf(pipelineStage);
                const stageIdx = stages.indexOf(stage);
                const isActive = stageIdx <= currentIdx;
                return (
                  <div
                    key={stage}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      isActive ? "bg-primary" : "bg-muted"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Pipeline Result */}
        {pipelineResult && (
          <div className="mt-4 flex items-center justify-between rounded-lg bg-green-500/10 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-green-500">Audit Complete</p>
              <p className="text-xs text-muted-foreground">
                Score: {pipelineResult.score}/100 &middot; {pipelineResult.findingsCount} findings
              </p>
            </div>
            <button
              onClick={() =>
                router.push(
                  `/dashboard/projects/${pipelineResult.projectId}/audits/${pipelineResult.auditId}`
                )
              }
              className="rounded-lg bg-green-500 px-4 py-2 text-sm font-medium text-white hover:bg-green-600"
            >
              View Results
            </button>
          </div>
        )}

        {/* Pipeline Error */}
        {pipelineError && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-red-500/10 px-4 py-3">
            <XCircle size={16} className="text-red-500 shrink-0" />
            <p className="text-sm text-red-500">{pipelineError}</p>
          </div>
        )}
      </div>

      {/* Health Score + Stats */}
      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {/* UX Health Score */}
        <div className="col-span-2 sm:col-span-1 flex flex-col items-center justify-center rounded-xl border border-border bg-card p-6">
          <div className="relative h-28 w-28 sm:h-32 sm:w-32">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-muted"
              />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                strokeDasharray={`${(stats.avgScore / 100) * 327} 327`}
                strokeLinecap="round"
                className={
                  stats.avgScore >= 80
                    ? "text-green-500"
                    : stats.avgScore >= 60
                    ? "text-yellow-500"
                    : "text-red-500"
                }
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold">{stats.avgScore}</span>
              <span className="text-xs text-muted-foreground">Health</span>
            </div>
          </div>
          <p className="mt-3 text-sm font-medium">UX Health Score</p>
        </div>

        {/* Stat cards */}
        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-500/10 p-2">
              <FolderKanban size={20} className="text-blue-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.projects}</p>
              <p className="text-sm text-muted-foreground">Projects</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-500/10 p-2">
              <Search size={20} className="text-green-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.audits}</p>
              <p className="text-sm text-muted-foreground">Audits</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-orange-500/10 p-2">
              <AlertTriangle size={20} className="text-orange-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.findings}</p>
              <p className="text-sm text-muted-foreground">Findings</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-4 sm:gap-6 grid-cols-1 lg:grid-cols-2">
        {/* Severity Distribution Pie Chart */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold mb-4">Severity Distribution</h2>
          {loading ? (
            <Skeleton variant="chart" />
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData.filter((d) => d.count > 0)}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={70}
                    dataKey="count"
                    nameKey="name"
                    strokeWidth={0}
                  >
                    {chartData
                      .filter((d) => d.count > 0)
                      .map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-4 mt-2">
            {chartData.map((d) => (
              <div key={d.name} className="flex items-center gap-1.5">
                <div
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: d.color }}
                />
                <span className="text-xs text-muted-foreground">
                  {d.name}: {d.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* UX Score Trend Line Chart */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold mb-4">UX Score Trend</h2>
          {loading ? (
            <Skeleton variant="chart" />
          ) : scoreTrend.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center">
              <Search size={24} className="text-muted-foreground mb-2" />
              <p className="text-xs text-muted-foreground">
                Run audits to see score trends
              </p>
            </div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreTrend}>
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#a1a1aa", fontSize: 12 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#a1a1aa", fontSize: 12 }}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ fill: "#3b82f6", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid gap-4 sm:gap-6 grid-cols-1 lg:grid-cols-2">
        {/* Audits Over Time Bar Chart */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold mb-4">Audits Over Time</h2>
          {loading ? (
            <Skeleton variant="chart" />
          ) : auditsOverTime.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center">
              <Search size={24} className="text-muted-foreground mb-2" />
              <p className="text-xs text-muted-foreground">
                No audits yet
              </p>
            </div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={auditsOverTime} barCategoryGap="25%">
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#a1a1aa", fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#a1a1aa", fontSize: 12 }}
                    allowDecimals={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Category Breakdown Radar Chart */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold mb-4">Category Breakdown</h2>
          {loading ? (
            <Skeleton variant="chart" />
          ) : categoryData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center">
              <Search size={24} className="text-muted-foreground mb-2" />
              <p className="text-xs text-muted-foreground">
                No findings to categorize yet
              </p>
            </div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={categoryData}>
                  <PolarGrid stroke="#27272a" />
                  <PolarAngleAxis
                    dataKey="category"
                    tick={{ fill: "#a1a1aa", fontSize: 11 }}
                  />
                  <PolarRadiusAxis tick={false} axisLine={false} />
                  <Radar
                    dataKey="count"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.3}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Audits */}
      <div className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-sm font-semibold mb-4">Recent Audits</h2>
        {recentAudits.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Search size={32} className="text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">
              No audits yet. Create a project to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentAudits.map((audit) => (
              <Link
                key={audit.id}
                href={`/dashboard/projects/${audit.project_id}/audits/${audit.id}`}
                className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3 hover:bg-accent/50 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium">{audit.project_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(audit.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                      audit.status === "completed"
                        ? "bg-green-500/10 text-green-500"
                        : audit.status === "running"
                        ? "bg-blue-500/10 text-blue-500"
                        : audit.status === "failed"
                        ? "bg-red-500/10 text-red-500"
                        : "bg-zinc-500/10 text-zinc-400"
                    }`}
                  >
                    {audit.status}
                  </span>
                  {audit.score !== null && (
                    <span className="text-sm font-semibold">
                      {audit.score}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-semibold mb-3">Quick Actions</h2>
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
          <Link
            href="/dashboard/projects/new"
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent transition-colors"
          >
            <div className="rounded-lg bg-primary/10 p-2">
              <Plus size={18} className="text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium">New Project</p>
              <p className="text-xs text-muted-foreground">
                Add a product to audit
              </p>
            </div>
            <ArrowRight size={16} className="ml-auto text-muted-foreground shrink-0" />
          </Link>

          <Link
            href="/dashboard/projects"
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent transition-colors"
          >
            <div className="rounded-lg bg-green-500/10 p-2">
              <Search size={18} className="text-green-500" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium">Run Audit</p>
              <p className="text-xs text-muted-foreground">
                Start a UX audit
              </p>
            </div>
            <ArrowRight size={16} className="ml-auto text-muted-foreground shrink-0" />
          </Link>

          <Link
            href="/dashboard/settings"
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent transition-colors"
          >
            <div className="rounded-lg bg-orange-500/10 p-2">
              <Settings size={18} className="text-orange-500" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium">API Keys</p>
              <p className="text-xs text-muted-foreground">
                Configure LLM keys
              </p>
            </div>
            <ArrowRight size={16} className="ml-auto text-muted-foreground shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
}
