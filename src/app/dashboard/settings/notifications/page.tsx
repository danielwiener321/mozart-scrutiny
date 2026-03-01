"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Bell, Mail, AlertTriangle, Save, Loader2 } from "lucide-react";

interface NotificationPrefs {
  emailOnAuditComplete: boolean;
  emailOnCriticalFinding: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  emailOnAuditComplete: true,
  emailOnCriticalFinding: true,
};

export default function NotificationsPage() {
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("scrutiny_notification_prefs");
    if (stored) {
      try {
        setPrefs(JSON.parse(stored));
      } catch {
        // use defaults
      }
    }
    setLoaded(true);
  }, []);

  function handleToggle(key: keyof NotificationPrefs) {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
    setMessage("");
  }

  async function handleSave() {
    setSaving(true);
    localStorage.setItem("scrutiny_notification_prefs", JSON.stringify(prefs));
    // Simulate network delay
    await new Promise((r) => setTimeout(r, 300));
    toast.success("Notification preferences saved");
    setMessage("Notification preferences saved");
    setSaving(false);
  }

  if (!loaded) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <Link
          href="/dashboard/settings"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft size={14} />
          Back to settings
        </Link>
        <h1 className="text-2xl font-bold">Notification Preferences</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Choose when and how you want to be notified
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Mail size={16} />
            Email Notifications
          </h2>
        </div>

        <div className="divide-y divide-border">
          <div className="flex items-center justify-between px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-500/10 p-2">
                <Bell size={16} className="text-green-500" />
              </div>
              <div>
                <p className="text-sm font-medium">Audit Complete</p>
                <p className="text-xs text-muted-foreground">
                  Get notified when an audit finishes running
                </p>
              </div>
            </div>
            <button
              onClick={() => handleToggle("emailOnAuditComplete")}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                prefs.emailOnAuditComplete ? "bg-primary" : "bg-muted"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  prefs.emailOnAuditComplete
                    ? "translate-x-6"
                    : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-red-500/10 p-2">
                <AlertTriangle size={16} className="text-red-500" />
              </div>
              <div>
                <p className="text-sm font-medium">Critical Finding</p>
                <p className="text-xs text-muted-foreground">
                  Get notified when a critical issue is found
                </p>
              </div>
            </div>
            <button
              onClick={() => handleToggle("emailOnCriticalFinding")}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                prefs.emailOnCriticalFinding ? "bg-primary" : "bg-muted"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  prefs.emailOnCriticalFinding
                    ? "translate-x-6"
                    : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="border-t border-border px-5 py-4">
          {message && (
            <p className="text-sm text-green-500 mb-3">{message}</p>
          )}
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
            {saving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </div>
    </div>
  );
}
