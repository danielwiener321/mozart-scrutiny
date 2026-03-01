"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  FolderKanban,
  Globe,
  Beaker,
} from "lucide-react";
import {
  getDemoStats,
  DEMO_FINDINGS,
  DEMO_JOURNEYS,
  DEMO_STEPS,
} from "@/components/demo-data";

const severityConfig: Record<string, { color: string; bg: string }> = {
  critical: { color: "text-red-500", bg: "bg-red-500/10" },
  major: { color: "text-orange-500", bg: "bg-orange-500/10" },
  minor: { color: "text-yellow-500", bg: "bg-yellow-500/10" },
  cosmetic: { color: "text-indigo-400", bg: "bg-indigo-500/10" },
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
  const [expandedJourneys, setExpandedJourneys] = useState<Set<string>>(
    new Set(["demo-journey-onboarding"])
  );
  const [expandedFindings, setExpandedFindings] = useState<Set<string>>(
    new Set()
  );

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

  // Group findings by journey
  const findingsByJourney: Record<string, typeof DEMO_FINDINGS> = {};
  for (const f of DEMO_FINDINGS) {
    const key = f.journey_id || "uncategorized";
    if (!findingsByJourney[key]) findingsByJourney[key] = [];
    findingsByJourney[key].push(f);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Demo Mode Banner */}
      <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-amber-500/20 border-b border-amber-500/30">
        <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 px-4 py-2.5">
          <Beaker size={16} className="text-amber-500 shrink-0" />
          <span className="text-sm font-medium text-amber-500">
            Demo Mode
          </span>
          <span className="text-sm text-amber-500/70">
            &mdash; This is sample data. Sign up to audit your own product.
          </span>
        </div>
      </div>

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

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Project Header */}
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
            <FolderKanban size={14} />
            <span>Demo Project</span>
          </div>
          <h1 className="text-2xl font-bold">{demo.project.name}</h1>
          <div className="flex items-center gap-3 mt-2">
            <span className="flex items-center gap-1.5 text-sm text-green-500">
              <CheckCircle2 size={16} />
              Completed
            </span>
            <span className="text-xs text-muted-foreground">
              {new Date(demo.audit.created_at).toLocaleDateString()} at{" "}
              {new Date(demo.audit.created_at).toLocaleTimeString()}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
            <Globe size={14} />
            <span>{demo.project.url}</span>
          </div>
        </div>

        {/* Score + summary stat cards */}
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
              UX Score
            </p>
            <p
              className={`text-3xl font-bold ${getScoreColor(demo.audit.score)}`}
            >
              {demo.audit.score}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
              Total Findings
            </p>
            <p className="text-3xl font-bold">{DEMO_FINDINGS.length}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
              Critical
            </p>
            <p className="text-3xl font-bold text-red-500">
              {demo.severityCounts.critical || 0}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
              Major
            </p>
            <p className="text-3xl font-bold text-orange-500">
              {demo.severityCounts.major || 0}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-medium text-muted-foreground uppercase mb-1">
              Minor
            </p>
            <p className="text-3xl font-bold text-yellow-500">
              {demo.severityCounts.minor || 0}
            </p>
          </div>
        </div>

        {/* Summary */}
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm">{demo.audit.summary}</p>
        </div>

        {/* Journey-by-journey timeline */}
        <div>
          <h2 className="text-lg font-semibold mb-4">
            Step-by-Step Audit Timeline
          </h2>
          <div className="space-y-3">
            {DEMO_JOURNEYS.map((journey) => {
              const journeySteps = DEMO_STEPS.filter(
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
                        <AlertTriangle size={14} className="text-red-500" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border">
                      <div className="divide-y divide-border">
                        {journeySteps.map((step) => {
                          const stepFindings = journeyFindings.filter(
                            (f) => f.step_index === step.step_order
                          );

                          return (
                            <div key={step.id} className="px-5 py-4">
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
                                                {finding.recommendation && (
                                                  <div>
                                                    <h4 className="text-xs font-medium text-muted-foreground uppercase mb-1">
                                                      Recommendation
                                                    </h4>
                                                    <p className="text-sm">
                                                      {finding.recommendation}
                                                    </p>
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
                    </div>
                  )}
                </div>
              );
            })}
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
