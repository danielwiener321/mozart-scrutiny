"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  Plus,
  Search,
  Route,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  FolderKanban,
  Settings,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

const severityData = [
  { name: "Critical", count: 0, color: "#ef4444" },
  { name: "Major", count: 0, color: "#f97316" },
  { name: "Minor", count: 0, color: "#eab308" },
  { name: "Cosmetic", count: 0, color: "#6366f1" },
];

export default function DashboardHome() {
  const [stats, setStats] = useState({
    projects: 0,
    audits: 0,
    findings: 0,
    avgScore: 0,
  });
  const [recentAudits, setRecentAudits] = useState<
    { id: string; project_name: string; score: number | null; status: string; created_at: string }[]
  >([]);
  const [chartData, setChartData] = useState(severityData);
  const supabase = createClient();

  useEffect(() => {
    async function loadDashboard() {
      const { data: projects } = await supabase
        .from("projects")
        .select("id", { count: "exact" });

      const { data: audits, count: auditCount } = await supabase
        .from("audits")
        .select("id, score, status, created_at, project_id", { count: "exact" })
        .order("created_at", { ascending: false })
        .limit(5);

      const { count: findingCount } = await supabase
        .from("findings")
        .select("id", { count: "exact", head: true });

      // Get severity distribution
      const { data: criticals } = await supabase
        .from("findings")
        .select("id", { count: "exact", head: true })
        .eq("severity", "critical");
      const { data: majors } = await supabase
        .from("findings")
        .select("id", { count: "exact", head: true })
        .eq("severity", "major");
      const { data: minors } = await supabase
        .from("findings")
        .select("id", { count: "exact", head: true })
        .eq("severity", "minor");
      const { data: cosmetics } = await supabase
        .from("findings")
        .select("id", { count: "exact", head: true })
        .eq("severity", "cosmetic");

      const scores = (audits || [])
        .filter((a) => a.score !== null)
        .map((a) => a.score as number);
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
          audits.map((a) => ({
            id: a.id,
            project_name: projectMap.get(a.project_id) || "Unknown",
            score: a.score,
            status: a.status,
            created_at: a.created_at,
          }))
        );
      }

      setChartData([
        { name: "Critical", count: criticals?.length || 0, color: "#ef4444" },
        { name: "Major", count: majors?.length || 0, color: "#f97316" },
        { name: "Minor", count: minors?.length || 0, color: "#eab308" },
        { name: "Cosmetic", count: cosmetics?.length || 0, color: "#6366f1" },
      ]);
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

      {/* Health Score + Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* UX Health Score */}
        <div className="col-span-1 flex flex-col items-center justify-center rounded-xl border border-border bg-card p-6">
          <div className="relative h-32 w-32">
            <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120">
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
        <div className="rounded-xl border border-border bg-card p-6">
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

        <div className="rounded-xl border border-border bg-card p-6">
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

        <div className="rounded-xl border border-border bg-card p-6">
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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Issues by Severity */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold mb-4">Issues by Severity</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barCategoryGap="25%">
                <XAxis
                  dataKey="name"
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
                <Tooltip
                  contentStyle={{
                    background: "#18181b",
                    border: "1px solid #27272a",
                    borderRadius: "8px",
                    color: "#fafafa",
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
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
                <div
                  key={audit.id}
                  className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3"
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
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-semibold mb-3">Quick Actions</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            href="/dashboard/projects/new"
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent transition-colors"
          >
            <div className="rounded-lg bg-primary/10 p-2">
              <Plus size={18} className="text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">New Project</p>
              <p className="text-xs text-muted-foreground">
                Add a product to audit
              </p>
            </div>
            <ArrowRight size={16} className="ml-auto text-muted-foreground" />
          </Link>

          <Link
            href="/dashboard/projects"
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent transition-colors"
          >
            <div className="rounded-lg bg-green-500/10 p-2">
              <Search size={18} className="text-green-500" />
            </div>
            <div>
              <p className="text-sm font-medium">Run Audit</p>
              <p className="text-xs text-muted-foreground">
                Start a UX audit
              </p>
            </div>
            <ArrowRight size={16} className="ml-auto text-muted-foreground" />
          </Link>

          <Link
            href="/dashboard/settings"
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent transition-colors"
          >
            <div className="rounded-lg bg-orange-500/10 p-2">
              <Settings size={18} className="text-orange-500" />
            </div>
            <div>
              <p className="text-sm font-medium">API Keys</p>
              <p className="text-xs text-muted-foreground">
                Configure LLM keys
              </p>
            </div>
            <ArrowRight size={16} className="ml-auto text-muted-foreground" />
          </Link>
        </div>
      </div>
    </div>
  );
}
