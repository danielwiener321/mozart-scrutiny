"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft,
  Plus,
  Route,
  Trash2,
  ChevronRight,
  Loader2,
} from "lucide-react";

interface Journey {
  id: string;
  name: string;
  persona: string | null;
  priority: string;
  auto_generated: boolean;
  created_at: string;
  step_count?: number;
}

interface JourneyStep {
  id: string;
  step_order: number;
  action: string;
  expected_outcome: string | null;
}

export default function JourneysPage() {
  const params = useParams();
  const projectId = params.id as string;
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [stepsCache, setStepsCache] = useState<Record<string, JourneyStep[]>>(
    {}
  );
  const [loadingSteps, setLoadingSteps] = useState<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: project } = await supabase
        .from("projects")
        .select("name")
        .eq("id", projectId)
        .single();
      setProjectName(project?.name || "");

      const { data } = await supabase
        .from("journeys")
        .select("*")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false });

      if (data) {
        // Get step counts
        const withCounts = await Promise.all(
          data.map(async (j) => {
            const { count } = await supabase
              .from("journey_steps")
              .select("id", { count: "exact", head: true })
              .eq("journey_id", j.id);
            return { ...j, step_count: count || 0 };
          })
        );
        setJourneys(withCounts);
      }

      setLoading(false);
    }
    load();
  }, [projectId]);

  const fetchSteps = useCallback(
    async (journeyId: string) => {
      if (stepsCache[journeyId]) return;
      setLoadingSteps(journeyId);
      const { data } = await supabase
        .from("journey_steps")
        .select("id, step_order, action, expected_outcome")
        .eq("journey_id", journeyId)
        .order("step_order", { ascending: true });
      setStepsCache((prev) => ({ ...prev, [journeyId]: data || [] }));
      setLoadingSteps(null);
    },
    [stepsCache, supabase]
  );

  function toggleExpand(journeyId: string) {
    if (expandedId === journeyId) {
      setExpandedId(null);
    } else {
      setExpandedId(journeyId);
      fetchSteps(journeyId);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this journey?")) return;
    await supabase.from("journeys").delete().eq("id", id);
    toast.success("Journey deleted");
    setJourneys(journeys.filter((j) => j.id !== id));
    if (expandedId === id) setExpandedId(null);
  }

  const priorityColors: Record<string, string> = {
    critical: "bg-red-500/10 text-red-500",
    high: "bg-orange-500/10 text-orange-500",
    medium: "bg-yellow-500/10 text-yellow-500",
    low: "bg-zinc-500/10 text-zinc-400",
  };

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
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">User Journeys</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Define user flows to audit
            </p>
          </div>
          <Link
            href={`/dashboard/projects/${projectId}/journeys/new`}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 self-start sm:self-auto"
          >
            <Plus size={16} />
            New Journey
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center gap-4 rounded-xl border border-border bg-card p-4"
            >
              <div className="h-10 w-10 rounded-lg bg-muted animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-48 rounded bg-muted animate-pulse" />
                <div className="h-3 w-32 rounded bg-muted animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : journeys.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
          <Route size={40} className="text-muted-foreground mb-4" />
          <h2 className="text-lg font-semibold">No journeys yet</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Create a journey to start monitoring user flows
          </p>
          <Link
            href={`/dashboard/projects/${projectId}/journeys/new`}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus size={16} />
            Create Journey
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {journeys.map((journey) => {
            const isExpanded = expandedId === journey.id;
            const steps = stepsCache[journey.id];
            const isLoadingSteps = loadingSteps === journey.id;

            return (
              <div
                key={journey.id}
                className="rounded-xl border border-border bg-card overflow-hidden transition-colors hover:border-primary/30"
              >
                <div
                  className="flex items-center justify-between p-4 cursor-pointer"
                  onClick={() => toggleExpand(journey.id)}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="rounded-lg bg-primary/10 p-2 shrink-0">
                      <Route size={18} className="text-primary" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold truncate">
                        {journey.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        {journey.persona && (
                          <span className="text-xs text-muted-foreground">
                            {journey.persona}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                            priorityColors[journey.priority] ||
                            priorityColors.medium
                          }`}
                        >
                          {journey.priority}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {journey.step_count} steps
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(journey.id);
                      }}
                      className="rounded-lg p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                    <ChevronRight
                      size={16}
                      className={`text-muted-foreground transition-transform duration-200 ${
                        isExpanded ? "rotate-90" : ""
                      }`}
                    />
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border px-4 py-3 bg-muted/30">
                    {isLoadingSteps ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2
                          size={16}
                          className="animate-spin text-muted-foreground"
                        />
                      </div>
                    ) : !steps || steps.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-2">
                        No steps defined for this journey.
                      </p>
                    ) : (
                      <ol className="space-y-2">
                        {steps.map((step) => (
                          <li key={step.id} className="flex gap-3 text-sm">
                            <span className="shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-medium flex items-center justify-center mt-0.5">
                              {step.step_order}
                            </span>
                            <div className="min-w-0">
                              <p className="font-medium">{step.action}</p>
                              {step.expected_outcome && (
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  Expected: {step.expected_outcome}
                                </p>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
