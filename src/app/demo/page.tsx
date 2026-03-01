"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Search,
  AlertTriangle,
  FolderKanban,
  Globe,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { getDemoStats, DEMO_FINDINGS } from "@/components/demo-data";

const severityColors: Record<string, string> = {
  critical: "bg-red-500/10 text-red-500 border-red-500/20",
  major: "bg-orange-500/10 text-orange-500 border-orange-500/20",
  minor: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
  cosmetic: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
};

const categoryLabels: Record<string, string> = {
  accessibility: "Accessibility",
  ux: "UX",
  functional: "Functional",
  visual: "Visual",
  performance: "Performance",
};

export default function DemoPage() {
  const demo = getDemoStats();
  const [selectedSeverity, setSelectedSeverity] = useState<string | null>(null);
  const [expandedFinding, setExpandedFinding] = useState<string | null>(null);

  const filteredFindings = selectedSeverity
    ? DEMO_FINDINGS.filter((f) => f.severity === selectedSeverity)
    : DEMO_FINDINGS;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar */}
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto flex items-center justify-between px-4 sm:px-6 h-14">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              <ArrowLeft size={14} />
              Back
            </Link>
            <div className="h-4 w-px bg-border" />
            <span className="text-sm font-semibold">Demo Audit Report</span>
          </div>
          <Link
            href="/signup"
            className="text-sm bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 font-medium flex items-center gap-1.5"
          >
            Start Free
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Project Header */}
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
            <FolderKanban size={14} />
            <span>Demo Project</span>
          </div>
          <h1 className="text-2xl font-bold">{demo.project.name}</h1>
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
            <Globe size={14} />
            <span>{demo.project.url}</span>
          </div>
          <p className="text-sm text-muted-foreground mt-2 max-w-2xl">
            {demo.project.description}
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-5 text-center">
            <div className="relative mx-auto h-20 w-20 mb-2">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted" />
                <circle
                  cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="8"
                  strokeDasharray={`${(demo.audit.score / 100) * 327} 327`}
                  strokeLinecap="round"
                  className="text-yellow-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold">{demo.audit.score}</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">UX Health Score</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-500/10 p-2">
                <FolderKanban size={20} className="text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">42</p>
                <p className="text-sm text-muted-foreground">Pages Audited</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-500/10 p-2">
                <Search size={20} className="text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{demo.stats.audits}</p>
                <p className="text-sm text-muted-foreground">Audits Run</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-orange-500/10 p-2">
                <AlertTriangle size={20} className="text-orange-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{demo.stats.findings}</p>
                <p className="text-sm text-muted-foreground">Issues Found</p>
              </div>
            </div>
          </div>
        </div>

        {/* Severity Breakdown */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold mb-4">Severity Breakdown</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(demo.severityCounts).map(([severity, count]) => (
              <button
                key={severity}
                onClick={() =>
                  setSelectedSeverity(
                    selectedSeverity === severity ? null : severity
                  )
                }
                className={`rounded-lg border p-3 text-center transition-all ${
                  selectedSeverity === severity
                    ? severityColors[severity]
                    : "border-border hover:border-primary/30"
                }`}
              >
                <p className="text-2xl font-bold">{count}</p>
                <p className="text-xs capitalize text-muted-foreground">
                  {severity}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Audit Summary */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold mb-2 flex items-center gap-2">
            <CheckCircle2 size={16} className="text-green-500" />
            Audit Summary
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {demo.audit.summary}
          </p>
        </div>

        {/* Findings */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">
              Findings ({filteredFindings.length})
            </h2>
            {selectedSeverity && (
              <button
                onClick={() => setSelectedSeverity(null)}
                className="text-xs text-primary hover:underline"
              >
                Clear filter
              </button>
            )}
          </div>
          <div className="space-y-3">
            {filteredFindings.map((finding) => (
              <div
                key={finding.id}
                className="rounded-xl border border-border bg-card overflow-hidden"
              >
                <button
                  onClick={() =>
                    setExpandedFinding(
                      expandedFinding === finding.id ? null : finding.id
                    )
                  }
                  className="w-full flex items-start gap-3 px-5 py-4 text-left hover:bg-accent/30 transition-colors"
                >
                  <span
                    className={`mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize shrink-0 ${
                      severityColors[finding.severity]
                    }`}
                  >
                    {finding.severity}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{finding.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-muted-foreground capitalize">
                        {categoryLabels[finding.category] || finding.category}
                      </span>
                      {finding.page_url && (
                        <span className="text-xs text-muted-foreground truncate">
                          {finding.page_url}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
                {expandedFinding === finding.id && (
                  <div className="border-t border-border px-5 py-4 space-y-4">
                    <div>
                      <h4 className="text-xs font-medium uppercase text-muted-foreground mb-1">
                        Description
                      </h4>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {finding.description}
                      </p>
                    </div>
                    <div>
                      <h4 className="text-xs font-medium uppercase text-muted-foreground mb-1">
                        Recommendation
                      </h4>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {finding.recommendation}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-8 text-center">
          <h2 className="text-xl font-bold mb-2">
            Ready to audit your own product?
          </h2>
          <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
            Sign up free and get your first AI-powered UX audit in minutes. No
            credit card required.
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-xl text-sm font-semibold hover:bg-primary/90"
          >
            Start Auditing Free
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}
