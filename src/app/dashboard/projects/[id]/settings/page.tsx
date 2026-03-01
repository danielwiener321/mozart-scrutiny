"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Save,
  Trash2,
  AlertTriangle,
  Users,
  KeyRound,
  ArrowRight,
} from "lucide-react";

interface Project {
  id: string;
  name: string;
  url: string | null;
  description: string | null;
}

export default function ProjectSettingsPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [confirmDelete, setConfirmDelete] = useState("");
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("projects")
        .select("id, name, url, description")
        .eq("id", projectId)
        .single();
      if (data) {
        setProject(data);
        setName(data.name);
        setUrl(data.url || "");
        setDescription(data.description || "");
      }
      setLoading(false);
    }
    load();
  }, [projectId]);

  async function handleSave() {
    if (!name.trim()) {
      setError("Project name is required");
      toast.error("Project name is required");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          url: url.trim() || null,
          description: description.trim() || null,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setProject(data);
        setMessage("Settings saved successfully");
        toast.success("Settings saved");
      } else {
        const data = await res.json();
        setError(data.error || "Failed to save");
        toast.error(data.error || "Failed to save");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save settings";
      setError(msg);
      toast.error(msg);
    }
    setSaving(false);
  }

  async function handleDelete() {
    if (confirmDelete !== project?.name) return;
    setDeleting(true);
    setError("");

    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Project deleted");
        router.push("/dashboard/projects");
      } else {
        const data = await res.json();
        setError(data.error || "Failed to delete project");
        toast.error(data.error || "Failed to delete project");
        setDeleting(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete project";
      setError(msg);
      toast.error(msg);
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Project not found.</p>
        <Link
          href="/dashboard/projects"
          className="text-primary text-sm hover:underline mt-2 inline-block"
        >
          Back to projects
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft size={14} />
          Back to project
        </Link>
        <h1 className="text-2xl font-bold">Project Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage project configuration
        </p>
      </div>

      {/* General Settings */}
      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold">General</h2>
        </div>
        <div className="p-5 space-y-4">
          {message && (
            <div className="rounded-lg bg-green-500/10 border border-green-500/30 px-4 py-2 text-sm text-green-500">
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/30 px-4 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase mb-1.5 block">
              Project Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="My Project"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase mb-1.5 block">
              Website URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="https://example.com"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase mb-1.5 block">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary resize-none"
              placeholder="Brief description of the project..."
            />
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </div>

      {/* Audit Authentication */}
      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <KeyRound size={16} />
            Audit Authentication
          </h2>
        </div>
        <div className="p-5">
          <p className="text-sm text-muted-foreground mb-4">
            Configure how Scrutiny authenticates with your app during audits.
            This lets audits access pages behind login walls.
          </p>
          <Link
            href={`/dashboard/projects/${projectId}/settings/auth-config`}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent transition-colors"
          >
            <KeyRound size={14} />
            Configure Auth
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Team Access */}
      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Users size={16} />
            Team Access
          </h2>
        </div>
        <div className="p-5">
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Users size={32} className="text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">
              Team collaboration is coming soon. You&apos;ll be able to invite
              team members to view and manage this project.
            </p>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="rounded-xl border border-destructive/50 bg-card">
        <div className="border-b border-destructive/50 px-5 py-4">
          <h2 className="text-sm font-semibold text-destructive flex items-center gap-2">
            <AlertTriangle size={16} />
            Danger Zone
          </h2>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <h3 className="text-sm font-medium">Delete this project</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Once you delete a project, there is no going back. This will
              permanently delete the project, all audits, findings, journeys,
              and knowledge items.
            </p>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              Type <span className="font-bold text-foreground">{project.name}</span> to
              confirm
            </label>
            <input
              type="text"
              value={confirmDelete}
              onChange={(e) => setConfirmDelete(e.target.value)}
              className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-destructive focus:outline-none focus:ring-1 focus:ring-destructive"
              placeholder={project.name}
            />
          </div>

          <button
            onClick={handleDelete}
            disabled={confirmDelete !== project.name || deleting}
            className="inline-flex items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-white hover:bg-destructive/90 disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Trash2 size={16} />
            )}
            {deleting ? "Deleting..." : "Delete Project"}
          </button>
        </div>
      </div>
    </div>
  );
}
