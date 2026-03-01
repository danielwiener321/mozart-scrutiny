"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { createClient } from "@/lib/supabase/client";
import {
  LayoutDashboard,
  FolderKanban,
  Plug,
  Settings,
  Plus,
  Search,
  Key,
  Bell,
  FileText,
} from "lucide-react";

interface Project {
  id: string;
  name: string;
  url: string | null;
}

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const router = useRouter();

  const toggle = useCallback(() => {
    setOpen((prev) => !prev);
    setSearch("");
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        toggle();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [toggle]);

  useEffect(() => {
    if (open) {
      const supabase = createClient();
      supabase
        .from("projects")
        .select("id, name, url")
        .order("created_at", { ascending: false })
        .limit(20)
        .then(({ data }) => {
          setProjects(data || []);
        });
    }
  }, [open]);

  function runCommand(command: () => void) {
    setOpen(false);
    command();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60]">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => setOpen(false)}
      />
      <div className="relative flex items-start justify-center pt-[20vh] px-4">
        <Command
          className="w-full max-w-lg rounded-xl border border-border bg-card shadow-2xl overflow-hidden"
          loop
        >
          <div className="flex items-center gap-2 border-b border-border px-4">
            <Search size={16} className="text-muted-foreground shrink-0" />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder="Search pages, projects, actions..."
              className="flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground"
              autoFocus
            />
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground font-mono">
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-[300px] overflow-y-auto p-2">
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
              No results found.
            </Command.Empty>

            <Command.Group
              heading="Pages"
              className="[&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-medium"
            >
              <Command.Item
                onSelect={() => runCommand(() => router.push("/dashboard"))}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent"
              >
                <LayoutDashboard size={16} className="text-muted-foreground" />
                Dashboard
              </Command.Item>
              <Command.Item
                onSelect={() =>
                  runCommand(() => router.push("/dashboard/projects"))
                }
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent"
              >
                <FolderKanban size={16} className="text-muted-foreground" />
                Projects
              </Command.Item>
              <Command.Item
                onSelect={() =>
                  runCommand(() => router.push("/dashboard/integrations"))
                }
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent"
              >
                <Plug size={16} className="text-muted-foreground" />
                Integrations
              </Command.Item>
              <Command.Item
                onSelect={() =>
                  runCommand(() => router.push("/dashboard/settings"))
                }
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent"
              >
                <Settings size={16} className="text-muted-foreground" />
                Settings
              </Command.Item>
              <Command.Item
                onSelect={() =>
                  runCommand(() =>
                    router.push("/dashboard/settings/notifications")
                  )
                }
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent"
              >
                <Bell size={16} className="text-muted-foreground" />
                Notification Preferences
              </Command.Item>
            </Command.Group>

            <Command.Group
              heading="Actions"
              className="[&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-medium"
            >
              <Command.Item
                onSelect={() =>
                  runCommand(() => router.push("/dashboard/projects/new"))
                }
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent"
              >
                <Plus size={16} className="text-muted-foreground" />
                Create New Project
              </Command.Item>
              <Command.Item
                onSelect={() =>
                  runCommand(() => router.push("/dashboard/settings"))
                }
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent"
              >
                <Key size={16} className="text-muted-foreground" />
                Manage API Keys
              </Command.Item>
            </Command.Group>

            {projects.length > 0 && (
              <Command.Group
                heading="Projects"
                className="[&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-medium"
              >
                {projects.map((project) => (
                  <Command.Item
                    key={project.id}
                    value={`project ${project.name} ${project.url || ""}`}
                    onSelect={() =>
                      runCommand(() =>
                        router.push(`/dashboard/projects/${project.id}`)
                      )
                    }
                    className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent"
                  >
                    <FileText size={16} className="text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="truncate">{project.name}</p>
                      {project.url && (
                        <p className="text-xs text-muted-foreground truncate">
                          {project.url}
                        </p>
                      )}
                    </div>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
