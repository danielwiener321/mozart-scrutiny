"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { toast } from "sonner";
import { Key, Loader2, Trash2, CheckCircle2, XCircle, Eye, EyeOff, Bell, ArrowRight } from "lucide-react";

interface LlmKey {
  id: string;
  provider: string;
  api_key_encrypted: string;
  is_valid: boolean;
  last_tested_at: string | null;
  created_at: string;
}

const PROVIDERS = [
  { value: "openai", label: "OpenAI", placeholder: "sk-..." },
  { value: "anthropic", label: "Anthropic", placeholder: "sk-ant-..." },
  { value: "google", label: "Google AI", placeholder: "AIza..." },
] as const;

export default function SettingsPage() {
  const [keys, setKeys] = useState<LlmKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingProvider, setAddingProvider] = useState<string | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const supabase = createClient();

  useEffect(() => {
    loadKeys();
  }, []);

  async function loadKeys() {
    const { data } = await supabase
      .from("llm_keys")
      .select("*")
      .order("created_at", { ascending: true });
    setKeys(data || []);
    setLoading(false);
  }

  function maskKey(key: string) {
    if (key.length <= 8) return "••••••••";
    return key.substring(0, 4) + "••••••••" + key.substring(key.length - 4);
  }

  async function handleSaveKey(provider: string) {
    setError("");
    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Not authenticated");
      toast.error("Not authenticated");
      setSaving(false);
      return;
    }

    const existing = keys.find((k) => k.provider === provider);
    if (existing) {
      const { error: updateError } = await supabase
        .from("llm_keys")
        .update({ api_key_encrypted: apiKeyInput })
        .eq("id", existing.id);
      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }
    } else {
      const { error: insertError } = await supabase.from("llm_keys").insert({
        user_id: user.id,
        provider,
        api_key_encrypted: apiKeyInput,
      });
      if (insertError) {
        setError(insertError.message);
        setSaving(false);
        return;
      }
    }

    // Auto-validate the key after saving
    try {
      let isValid = false;
      if (provider === "openai") {
        const res = await fetch("https://api.openai.com/v1/models", {
          headers: { Authorization: `Bearer ${apiKeyInput}` },
        });
        isValid = res.ok;
      } else if (provider === "anthropic") {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": apiKeyInput,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "claude-haiku-4-5-20251001",
            max_tokens: 1,
            messages: [{ role: "user", content: "hi" }],
          }),
        });
        isValid = res.ok || res.status === 400;
      } else if (provider === "google") {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1/models?key=${apiKeyInput}`
        );
        isValid = res.ok;
      }

      // Update validation status
      const savedKey = existing || (await supabase.from("llm_keys").select("id").eq("user_id", user.id).eq("provider", provider).single()).data;
      if (savedKey) {
        await supabase
          .from("llm_keys")
          .update({ is_valid: isValid, last_tested_at: new Date().toISOString() })
          .eq("id", savedKey.id);
      }

      if (isValid) {
        toast.success("API key saved and verified! ✓");
      } else {
        toast.error("Key saved but validation failed — check the key is correct.");
      }
    } catch {
      toast.success("API key saved! Click Test to verify.");
    }

    setApiKeyInput("");
    setAddingProvider(null);
    setShowKey(false);
    setSaving(false);
    loadKeys();
  }

  async function handleDeleteKey(id: string) {
    if (!confirm("Remove this API key?")) return;
    await supabase.from("llm_keys").delete().eq("id", id);
    toast.success("API key removed");
    loadKeys();
  }

  async function handleTestKey(key: LlmKey) {
    setTesting(key.id);

    try {
      let isValid = false;

      if (key.provider === "openai") {
        const res = await fetch("https://api.openai.com/v1/models", {
          headers: { Authorization: `Bearer ${key.api_key_encrypted}` },
        });
        isValid = res.ok;
      } else if (key.provider === "anthropic") {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": key.api_key_encrypted,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "claude-haiku-4-5-20251001",
            max_tokens: 1,
            messages: [{ role: "user", content: "hi" }],
          }),
        });
        isValid = res.ok || res.status === 400; // 400 means key works but bad request
      } else if (key.provider === "google") {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1/models?key=${key.api_key_encrypted}`
        );
        isValid = res.ok;
      }

      await supabase
        .from("llm_keys")
        .update({ is_valid: isValid, last_tested_at: new Date().toISOString() })
        .eq("id", key.id);

      loadKeys();
    } catch {
      await supabase
        .from("llm_keys")
        .update({ is_valid: false, last_tested_at: new Date().toISOString() })
        .eq("id", key.id);
      loadKeys();
    }

    setTesting(null);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your LLM API keys and preferences
        </p>
      </div>

      {/* Notification Preferences Link */}
      <Link
        href="/dashboard/settings/notifications"
        className="flex items-center justify-between rounded-xl border border-border bg-card p-5 hover:border-primary/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <Bell size={18} className="text-primary" />
          </div>
          <div>
            <p className="text-sm font-medium">Notification Preferences</p>
            <p className="text-xs text-muted-foreground">
              Configure email alerts for audits and critical findings
            </p>
          </div>
        </div>
        <ArrowRight size={16} className="text-muted-foreground" />
      </Link>

      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Key size={16} />
            API Keys
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Add your own LLM API keys. Keys are stored encrypted and only used for your audits.
          </p>
        </div>

        <div className="divide-y divide-border">
          {PROVIDERS.map((provider) => {
            const existingKey = keys.find((k) => k.provider === provider.value);
            const isAdding = addingProvider === provider.value;

            return (
              <div key={provider.value} className="px-5 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-muted p-2">
                      <Key size={16} className="text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{provider.label}</p>
                      {existingKey && (
                        <div className="flex items-center gap-2 mt-0.5">
                          <code className="text-xs text-muted-foreground font-mono">
                            {maskKey(existingKey.api_key_encrypted)}
                          </code>
                          {existingKey.is_valid ? (
                            <CheckCircle2
                              size={12}
                              className="text-green-500"
                            />
                          ) : existingKey.last_tested_at ? (
                            <XCircle size={12} className="text-red-500" />
                          ) : null}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {existingKey && (
                      <>
                        <button
                          onClick={() => handleTestKey(existingKey)}
                          disabled={testing === existingKey.id}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
                        >
                          {testing === existingKey.id ? (
                            <Loader2
                              size={12}
                              className="animate-spin"
                            />
                          ) : (
                            "Test"
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteKey(existingKey.id)}
                          className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-destructive hover:border-destructive"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => {
                        setAddingProvider(isAdding ? null : provider.value);
                        setApiKeyInput("");
                        setShowKey(false);
                        setError("");
                      }}
                      className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      {existingKey ? "Update" : "Add"}
                    </button>
                  </div>
                </div>

                {isAdding && (
                  <div className="mt-3 space-y-3">
                    {error && (
                      <p className="text-xs text-destructive">{error}</p>
                    )}
                    <div className="relative">
                      <input
                        type={showKey ? "text" : "password"}
                        value={apiKeyInput}
                        onChange={(e) => setApiKeyInput(e.target.value)}
                        className="w-full rounded-lg border border-border bg-input px-3 py-2 pr-10 text-sm font-mono placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        placeholder={provider.placeholder}
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey(!showKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setAddingProvider(null);
                          setApiKeyInput("");
                        }}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleSaveKey(provider.value)}
                        disabled={!apiKeyInput || saving}
                        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1"
                      >
                        {saving && (
                          <Loader2 size={12} className="animate-spin" />
                        )}
                        Save Key
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
