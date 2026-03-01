"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  KeyRound,
  Cookie,
  Shield,
  MonitorPlay,
  CheckCircle2,
  Save,
  Trash2,
} from "lucide-react";

type AuthMethod = "credentials" | "cookie" | "token" | "playwright";

interface AuthConfig {
  method: AuthMethod;
  // credentials
  login_url?: string;
  username_selector?: string;
  password_selector?: string;
  submit_selector?: string;
  username?: string;
  password?: string;
  // cookie
  cookie_name?: string;
  cookie_value?: string;
  cookie_domain?: string;
  // token
  token_type?: string;
  token_value?: string;
  token_header?: string;
  // playwright
  recorded_cookies?: string;
  recorded_storage?: string;
  recorded_at?: string;
}

export default function AuthConfigPage() {
  const params = useParams();
  const projectId = params.id as string;
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [method, setMethod] = useState<AuthMethod>("credentials");
  const [config, setConfig] = useState<AuthConfig>({ method: "credentials" });
  const [hasExisting, setHasExisting] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: project } = await supabase
        .from("projects")
        .select("name, auth_config")
        .eq("id", projectId)
        .single();

      if (project) {
        setProjectName(project.name);
        if (project.auth_config) {
          const existing = project.auth_config as AuthConfig;
          setConfig(existing);
          setMethod(existing.method || "credentials");
          setHasExisting(true);
        }
      }
      setLoading(false);
    }
    load();
  }, [projectId, supabase]);

  function updateField(field: string, value: string) {
    setConfig((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSave() {
    setSaving(true);

    const authConfig: AuthConfig = { method };

    if (method === "credentials") {
      authConfig.login_url = config.login_url;
      authConfig.username_selector = config.username_selector || "#username, #email, [name='email'], [type='email']";
      authConfig.password_selector = config.password_selector || "#password, [name='password'], [type='password']";
      authConfig.submit_selector = config.submit_selector || "button[type='submit']";
      authConfig.username = config.username;
      authConfig.password = config.password;
    } else if (method === "cookie") {
      authConfig.cookie_name = config.cookie_name;
      authConfig.cookie_value = config.cookie_value;
      authConfig.cookie_domain = config.cookie_domain;
    } else if (method === "token") {
      authConfig.token_type = config.token_type || "Bearer";
      authConfig.token_value = config.token_value;
      authConfig.token_header = config.token_header || "Authorization";
    } else if (method === "playwright") {
      authConfig.recorded_cookies = config.recorded_cookies;
      authConfig.recorded_storage = config.recorded_storage;
      authConfig.recorded_at = config.recorded_at;
    }

    const { error } = await supabase
      .from("projects")
      .update({ auth_config: authConfig })
      .eq("id", projectId);

    if (error) {
      toast.error("Failed to save: " + error.message);
    } else {
      toast.success("Auth configuration saved");
      setHasExisting(true);
    }
    setSaving(false);
  }

  async function handleClear() {
    if (!confirm("Remove auth configuration? Audits will run without authentication."))
      return;

    const { error } = await supabase
      .from("projects")
      .update({ auth_config: null })
      .eq("id", projectId);

    if (error) {
      toast.error("Failed to clear: " + error.message);
    } else {
      toast.success("Auth configuration removed");
      setConfig({ method: "credentials" });
      setMethod("credentials");
      setHasExisting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const methods: Array<{
    id: AuthMethod;
    icon: React.ReactNode;
    label: string;
    description: string;
  }> = [
    {
      id: "credentials",
      icon: <KeyRound size={18} />,
      label: "Username / Password",
      description: "Scrutiny replays your login form during audits",
    },
    {
      id: "cookie",
      icon: <Cookie size={18} />,
      label: "Session Cookie",
      description: "Paste a session cookie value for authenticated access",
    },
    {
      id: "token",
      icon: <Shield size={18} />,
      label: "Auth Token",
      description: "Bearer token, API key, or custom header auth",
    },
    {
      id: "playwright",
      icon: <MonitorPlay size={18} />,
      label: "Record Login",
      description: "Record a login session with Playwright (paste captured state)",
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href={`/dashboard/projects/${projectId}/settings`}
          className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={16} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Audit Authentication</h1>
          <p className="text-sm text-muted-foreground">
            Configure how Scrutiny authenticates with {projectName}
          </p>
        </div>
      </div>

      {/* Info banner */}
      <div className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-400">
        When configured, Scrutiny will use these credentials to access
        authenticated pages during UX audits. Credentials are encrypted at rest.
      </div>

      {/* Method selector */}
      <div className="grid grid-cols-2 gap-3">
        {methods.map((m) => (
          <button
            key={m.id}
            onClick={() => {
              setMethod(m.id);
              setConfig((prev) => ({ ...prev, method: m.id }));
            }}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
              method === m.id
                ? "border-primary bg-primary/5"
                : "border-border bg-card hover:border-border/80"
            }`}
          >
            <div
              className={`mt-0.5 ${method === m.id ? "text-primary" : "text-muted-foreground"}`}
            >
              {m.icon}
            </div>
            <div>
              <p className="text-sm font-medium">{m.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {m.description}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Config form */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        {method === "credentials" && (
          <>
            <Field
              label="Login URL"
              placeholder="https://yourapp.com/login"
              value={config.login_url || ""}
              onChange={(v) => updateField("login_url", v)}
            />
            <Field
              label="Username / Email"
              placeholder="test@example.com"
              value={config.username || ""}
              onChange={(v) => updateField("username", v)}
            />
            <Field
              label="Password"
              type="password"
              placeholder="Enter password"
              value={config.password || ""}
              onChange={(v) => updateField("password", v)}
            />
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer hover:text-foreground">
                Advanced: CSS selectors
              </summary>
              <div className="mt-3 space-y-3">
                <Field
                  label="Username field selector"
                  placeholder="#email, [name='email']"
                  value={config.username_selector || ""}
                  onChange={(v) => updateField("username_selector", v)}
                  mono
                />
                <Field
                  label="Password field selector"
                  placeholder="#password, [name='password']"
                  value={config.password_selector || ""}
                  onChange={(v) => updateField("password_selector", v)}
                  mono
                />
                <Field
                  label="Submit button selector"
                  placeholder="button[type='submit']"
                  value={config.submit_selector || ""}
                  onChange={(v) => updateField("submit_selector", v)}
                  mono
                />
              </div>
            </details>
          </>
        )}

        {method === "cookie" && (
          <>
            <Field
              label="Cookie Name"
              placeholder="session_id, connect.sid, etc."
              value={config.cookie_name || ""}
              onChange={(v) => updateField("cookie_name", v)}
              mono
            />
            <Field
              label="Cookie Value"
              type="password"
              placeholder="Paste cookie value"
              value={config.cookie_value || ""}
              onChange={(v) => updateField("cookie_value", v)}
              mono
            />
            <Field
              label="Cookie Domain (optional)"
              placeholder=".yourapp.com"
              value={config.cookie_domain || ""}
              onChange={(v) => updateField("cookie_domain", v)}
              mono
            />
          </>
        )}

        {method === "token" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Token Type"
                placeholder="Bearer"
                value={config.token_type || ""}
                onChange={(v) => updateField("token_type", v)}
              />
              <Field
                label="Header Name"
                placeholder="Authorization"
                value={config.token_header || ""}
                onChange={(v) => updateField("token_header", v)}
                mono
              />
            </div>
            <Field
              label="Token Value"
              type="password"
              placeholder="Paste your API key or token"
              value={config.token_value || ""}
              onChange={(v) => updateField("token_value", v)}
              mono
            />
          </>
        )}

        {method === "playwright" && (
          <>
            <p className="text-sm text-muted-foreground">
              Run Playwright locally, log in to your app, then paste the
              captured browser state below. Scrutiny will replay this state
              during audits.
            </p>
            <div className="rounded-lg bg-muted/50 p-3 text-xs font-mono text-muted-foreground space-y-1">
              <p># Run in your terminal:</p>
              <p>npx playwright codegen --save-storage=auth.json yourapp.com</p>
              <p># Then paste the contents of auth.json below</p>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">
                Browser Storage State (JSON)
              </label>
              <textarea
                rows={8}
                value={config.recorded_storage || ""}
                onChange={(e) =>
                  updateField("recorded_storage", e.target.value)
                }
                placeholder='{"cookies": [...], "origins": [...]}'
                className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm font-mono placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary resize-y"
              />
            </div>
            {config.recorded_at && (
              <p className="text-xs text-muted-foreground">
                Recorded: {new Date(config.recorded_at).toLocaleString()}
              </p>
            )}
          </>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div>
          {hasExisting && (
            <button
              onClick={handleClear}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground hover:text-destructive hover:border-destructive"
            >
              <Trash2 size={14} />
              Remove Auth Config
            </button>
          )}
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 size={14} className="animate-spin" />
          ) : hasExisting ? (
            <CheckCircle2 size={14} />
          ) : (
            <Save size={14} />
          )}
          {saving ? "Saving..." : hasExisting ? "Update Configuration" : "Save Configuration"}
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  type = "text",
  placeholder,
  value,
  onChange,
  mono,
}: {
  label: string;
  type?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  mono?: boolean;
}) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-lg border border-border bg-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${mono ? "font-mono" : ""}`}
      />
    </div>
  );
}
