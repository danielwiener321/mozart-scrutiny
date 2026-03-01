"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft,
  Plus,
  Trash2,
  GripVertical,
  Loader2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

interface Step {
  id: string;
  action: string;
  expected_outcome: string;
}

let stepIdCounter = 0;
function newStep(): Step {
  return {
    id: `step-${++stepIdCounter}`,
    action: "",
    expected_outcome: "",
  };
}

export default function NewJourneyPage() {
  const params = useParams();
  const projectId = params.id as string;
  const router = useRouter();
  const supabase = createClient();

  const [name, setName] = useState("");
  const [persona, setPersona] = useState("");
  const [priority, setPriority] = useState("medium");
  const [steps, setSteps] = useState<Step[]>([newStep()]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function addStep() {
    setSteps([...steps, newStep()]);
  }

  function removeStep(id: string) {
    if (steps.length <= 1) return;
    setSteps(steps.filter((s) => s.id !== id));
  }

  function updateStep(id: string, field: keyof Step, value: string) {
    setSteps(
      steps.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  }

  function moveStep(index: number, direction: "up" | "down") {
    const newSteps = [...steps];
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= newSteps.length) return;
    [newSteps[index], newSteps[target]] = [newSteps[target], newSteps[index]];
    setSteps(newSteps);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const validSteps = steps.filter((s) => s.action.trim());
    if (validSteps.length === 0) {
      setError("Add at least one step with an action.");
      toast.error("Add at least one step with an action");
      return;
    }

    setLoading(true);

    // Create journey
    const { data: journey, error: journeyError } = await supabase
      .from("journeys")
      .insert({
        project_id: projectId,
        name,
        persona: persona || null,
        priority,
        auto_generated: false,
      })
      .select("id")
      .single();

    if (journeyError) {
      setError(journeyError.message);
      toast.error(journeyError.message);
      setLoading(false);
      return;
    }

    // Create steps
    const stepInserts = validSteps.map((s, i) => ({
      journey_id: journey.id,
      step_order: i + 1,
      action: s.action,
      expected_outcome: s.expected_outcome || null,
    }));

    const { error: stepsError } = await supabase
      .from("journey_steps")
      .insert(stepInserts);

    if (stepsError) {
      setError(stepsError.message);
      toast.error(stepsError.message);
      setLoading(false);
      return;
    }

    toast.success("Journey created!");
    router.push(`/dashboard/projects/${projectId}/journeys`);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href={`/dashboard/projects/${projectId}/journeys`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft size={14} />
          Back to journeys
        </Link>
        <h1 className="text-2xl font-bold">New Journey</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Define a user flow with steps and expected outcomes
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="name" className="text-sm font-medium">
              Journey name <span className="text-destructive">*</span>
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="New User Onboarding"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="persona" className="text-sm font-medium">
              Persona
            </label>
            <input
              id="persona"
              type="text"
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
              className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="Free trial user"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="priority" className="text-sm font-medium">
              Priority
            </label>
            <select
              id="priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        {/* Steps */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">
              Steps <span className="text-destructive">*</span>
            </label>
            <button
              type="button"
              onClick={addStep}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              <Plus size={12} />
              Add Step
            </button>
          </div>

          <div className="space-y-3">
            {steps.map((step, index) => (
              <div
                key={step.id}
                className="rounded-xl border border-border bg-card p-4"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveStep(index, "up")}
                      disabled={index === 0}
                      className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(index, "down")}
                      disabled={index === steps.length - 1}
                      className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowDown size={12} />
                    </button>
                  </div>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    {index + 1}
                  </span>
                  <span className="text-xs text-muted-foreground flex-1">
                    Step {index + 1}
                  </span>
                  {steps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeStep(step.id)}
                      className="p-1 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">
                      Action
                    </label>
                    <input
                      type="text"
                      value={step.action}
                      onChange={(e) =>
                        updateStep(step.id, "action", e.target.value)
                      }
                      className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="Navigate to homepage"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">
                      Expected Outcome
                    </label>
                    <input
                      type="text"
                      value={step.expected_outcome}
                      onChange={(e) =>
                        updateStep(step.id, "expected_outcome", e.target.value)
                      }
                      className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="Clear value prop, visible signup CTA"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <Link
            href={`/dashboard/projects/${projectId}/journeys`}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Create Journey
          </button>
        </div>
      </form>
    </div>
  );
}
