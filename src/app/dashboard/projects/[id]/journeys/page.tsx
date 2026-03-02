"use client";

import { useEffect, useState, useCallback, useRef } from "react";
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
  Pencil,
  Check,
  X,
  Sparkles,
  Calendar,
  User,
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
  const [editingJourneyId, setEditingJourneyId] = useState<string | null>(null);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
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

  async function saveJourney(id: string, updates: Partial<Pick<Journey, "name" | "persona" | "priority">>) {
    const { error } = await supabase
      .from("journeys")
      .update(updates)
      .eq("id", id);
    if (error) {
      toast.error("Failed to save journey");
      return;
    }
    setJourneys((prev) =>
      prev.map((j) => (j.id === id ? { ...j, ...updates } : j))
    );
    toast.success("Journey updated");
  }

  async function saveStep(stepId: string, journeyId: string, updates: Partial<Pick<JourneyStep, "action" | "expected_outcome">>) {
    const { error } = await supabase
      .from("journey_steps")
      .update(updates)
      .eq("id", stepId);
    if (error) {
      toast.error("Failed to save step");
      return;
    }
    setStepsCache((prev) => ({
      ...prev,
      [journeyId]: (prev[journeyId] || []).map((s) =>
        s.id === stepId ? { ...s, ...updates } : s
      ),
    }));
    toast.success("Step updated");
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
            const isEditing = editingJourneyId === journey.id;

            return (
              <div
                key={journey.id}
                className="rounded-xl border border-border bg-card overflow-hidden transition-colors hover:border-primary/30"
              >
                <div
                  className="flex items-center justify-between p-4 cursor-pointer"
                  onClick={() => !isEditing && toggleExpand(journey.id)}
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className="rounded-lg bg-primary/10 p-2 shrink-0">
                      <Route size={18} className="text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <JourneyEditor
                          journey={journey}
                          onSave={(updates) => {
                            saveJourney(journey.id, updates);
                            setEditingJourneyId(null);
                          }}
                          onCancel={() => setEditingJourneyId(null)}
                        />
                      ) : (
                        <>
                          <h3 className="text-sm font-semibold truncate">
                            {journey.name}
                          </h3>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {journey.persona && (
                              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <User size={10} />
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
                            {journey.auto_generated && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 text-purple-400 px-2 py-0.5 text-xs font-medium">
                                <Sparkles size={10} />
                                Auto
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <Calendar size={10} />
                              {new Date(journey.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!isEditing && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingJourneyId(journey.id);
                          setExpandedId(journey.id);
                          fetchSteps(journey.id);
                        }}
                        className="rounded-lg p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                        title="Edit journey"
                      >
                        <Pencil size={14} />
                      </button>
                    )}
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
                            <div className="min-w-0 flex-1">
                              {editingStepId === step.id ? (
                                <StepEditor
                                  step={step}
                                  onSave={(updates) => {
                                    saveStep(step.id, journey.id, updates);
                                    setEditingStepId(null);
                                  }}
                                  onCancel={() => setEditingStepId(null)}
                                />
                              ) : (
                                <div
                                  className="group cursor-pointer rounded-lg px-2 py-1 -mx-2 -my-1 hover:bg-muted/50 transition-colors"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingStepId(step.id);
                                  }}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="font-medium">{step.action}</p>
                                    <Pencil size={12} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-1" />
                                  </div>
                                  {step.expected_outcome && (
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                      Expected: {step.expected_outcome}
                                    </p>
                                  )}
                                </div>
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

function JourneyEditor({
  journey,
  onSave,
  onCancel,
}: {
  journey: Journey;
  onSave: (updates: Partial<Pick<Journey, "name" | "persona" | "priority">>) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(journey.name);
  const [persona, setPersona] = useState(journey.persona || "");
  const [priority, setPriority] = useState(journey.priority);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  function handleSave() {
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      persona: persona.trim() || null,
      priority,
    });
  }

  return (
    <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
      <input
        ref={nameRef}
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") handleSave();
          if (e.key === "Escape") onCancel();
        }}
        className="w-full rounded-lg border border-border bg-input px-3 py-1.5 text-sm font-semibold focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        placeholder="Journey name"
      />
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={persona}
          onChange={(e) => setPersona(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSave();
            if (e.key === "Escape") onCancel();
          }}
          className="flex-1 rounded-lg border border-border bg-input px-3 py-1 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          placeholder="Persona (optional)"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="rounded-lg border border-border bg-input px-2 py-1 text-xs focus:border-primary focus:outline-none"
        >
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button
          onClick={handleSave}
          className="rounded-lg p-1.5 text-green-500 hover:bg-green-500/10 transition-colors"
        >
          <Check size={14} />
        </button>
        <button
          onClick={onCancel}
          className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

function StepEditor({
  step,
  onSave,
  onCancel,
}: {
  step: JourneyStep;
  onSave: (updates: Partial<Pick<JourneyStep, "action" | "expected_outcome">>) => void;
  onCancel: () => void;
}) {
  const [action, setAction] = useState(step.action);
  const [expectedOutcome, setExpectedOutcome] = useState(step.expected_outcome || "");
  const actionRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    actionRef.current?.focus();
  }, []);

  function handleSave() {
    if (!action.trim()) return;
    onSave({
      action: action.trim(),
      expected_outcome: expectedOutcome.trim() || null,
    });
  }

  return (
    <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
      <input
        ref={actionRef}
        type="text"
        value={action}
        onChange={(e) => setAction(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") handleSave();
          if (e.key === "Escape") onCancel();
        }}
        className="w-full rounded-lg border border-border bg-input px-3 py-1.5 text-sm font-medium focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        placeholder="Step action"
      />
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={expectedOutcome}
          onChange={(e) => setExpectedOutcome(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSave();
            if (e.key === "Escape") onCancel();
          }}
          className="flex-1 rounded-lg border border-border bg-input px-3 py-1 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          placeholder="Expected outcome (optional)"
        />
        <button
          onClick={handleSave}
          className="rounded-lg p-1.5 text-green-500 hover:bg-green-500/10 transition-colors"
        >
          <Check size={14} />
        </button>
        <button
          onClick={onCancel}
          className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
