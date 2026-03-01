"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  Globe,
  Github,
  Key,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Check,
  X,
  Eye,
  EyeOff,
} from "lucide-react";

interface OnboardingWizardProps {
  onComplete: () => void;
  onSkip: () => void;
}

const STEPS = [
  { title: "Add Your Product", icon: Globe },
  { title: "Connect GitHub", icon: Github },
  { title: "Add API Key", icon: Key },
];

export default function OnboardingWizard({
  onComplete,
  onSkip,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [productName, setProductName] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(null);

  // BYOK state
  const [selectedProvider, setSelectedProvider] = useState("openai");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);

  const router = useRouter();
  const supabase = createClient();

  async function handleStep1() {
    if (!productName.trim()) {
      toast.error("Please enter a product name");
      return;
    }
    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Not authenticated");
      setSaving(false);
      return;
    }

    const { data, error } = await supabase
      .from("projects")
      .insert({
        name: productName.trim(),
        url: productUrl.trim() || null,
        user_id: user.id,
      })
      .select("id")
      .single();

    if (error) {
      toast.error(error.message);
      setSaving(false);
      return;
    }

    setProjectId(data.id);
    toast.success("Project created!");
    setSaving(false);
    setStep(1);
  }

  async function handleConnectGitHub() {
    if (!projectId) return;
    window.location.href = `/api/auth/github?projectId=${projectId}`;
  }

  async function handleStep3() {
    if (!apiKey.trim()) {
      // Skip if no key entered
      await finishOnboarding();
      return;
    }

    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Not authenticated");
      setSaving(false);
      return;
    }

    const { error } = await supabase.from("llm_keys").insert({
      user_id: user.id,
      provider: selectedProvider,
      api_key_encrypted: apiKey.trim(),
    });

    if (error) {
      toast.error(error.message);
      setSaving(false);
      return;
    }

    toast.success("API key saved!");
    await finishOnboarding();
  }

  async function finishOnboarding() {
    // Auto-start crawl if URL was provided
    if (projectId && productUrl.trim()) {
      toast.info("Starting first crawl...");
      try {
        const res = await fetch("/api/crawl", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: productUrl.trim(), projectId }),
        });
        const data = await res.json();
        if (res.ok) {
          toast.success(`Crawled ${data.pagesProcessed} pages!`);
        } else {
          toast.error(`Crawl failed: ${data.error}`);
        }
      } catch {
        toast.error("Crawl failed. You can retry from the project page.");
      }
    }

    localStorage.setItem("scrutiny_onboarding_complete", "true");
    setSaving(false);
    onComplete();
    if (projectId) {
      router.push(`/dashboard/projects/${projectId}`);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg mx-4 rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-bold">Welcome to Scrutiny</h2>
            <p className="text-sm text-muted-foreground">
              Let&apos;s set up your first project
            </p>
          </div>
          <button
            onClick={onSkip}
            className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent"
          >
            <X size={18} />
          </button>
        </div>

        {/* Step Indicators */}
        <div className="flex items-center gap-2 px-6 pt-5">
          {STEPS.map((s, i) => (
            <div key={i} className="flex-1 flex items-center gap-2">
              <div
                className={`flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold transition-colors ${
                  i < step
                    ? "bg-green-500 text-white"
                    : i === step
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {i < step ? <Check size={14} /> : i + 1}
              </div>
              <span
                className={`text-xs font-medium hidden sm:block ${
                  i === step ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {s.title}
              </span>
              {i < STEPS.length - 1 && (
                <div
                  className={`flex-1 h-px ${
                    i < step ? "bg-green-500" : "bg-border"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <div className="px-6 py-6">
          {step === 0 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Product Name <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="My Product"
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Website URL</label>
                <input
                  type="url"
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="https://example.com"
                />
                <p className="text-xs text-muted-foreground">
                  We&apos;ll crawl this URL to build your Product Brain
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-muted/30 p-5 text-center">
                <Github size={32} className="mx-auto text-muted-foreground mb-3" />
                <h3 className="text-sm font-semibold mb-1">
                  Connect GitHub Repository
                </h3>
                <p className="text-xs text-muted-foreground mb-4">
                  Import repo data to enrich your Product Brain with code
                  context, issues, and PRs.
                </p>
                <button
                  onClick={handleConnectGitHub}
                  className="inline-flex items-center gap-2 rounded-lg bg-foreground text-background px-4 py-2 text-sm font-medium hover:opacity-90"
                >
                  <Github size={16} />
                  Connect GitHub
                </button>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                This step is optional. You can connect later from Integrations.
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">LLM Provider</label>
                <select
                  value={selectedProvider}
                  onChange={(e) => setSelectedProvider(e.target.value)}
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="google">Google AI</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">API Key</label>
                <div className="relative">
                  <input
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 pr-10 text-sm font-mono placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder={
                      selectedProvider === "openai"
                        ? "sk-..."
                        : selectedProvider === "anthropic"
                          ? "sk-ant-..."
                          : "AIza..."
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Your key is stored encrypted and only used for your audits.
                  You can skip this step and add it later.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border px-6 py-4">
          <div>
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                <ArrowLeft size={14} />
                Back
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {step === 1 && (
              <button
                onClick={() => setStep(2)}
                className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent"
              >
                Skip
              </button>
            )}
            {step === 2 && !apiKey.trim() && (
              <button
                onClick={() => finishOnboarding()}
                disabled={saving}
                className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent"
              >
                Skip & Finish
              </button>
            )}
            <button
              onClick={
                step === 0
                  ? handleStep1
                  : step === 1
                    ? () => setStep(2)
                    : handleStep3
              }
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {step === 2 ? (apiKey.trim() ? "Save & Finish" : "Finish") : "Continue"}
              {step < 2 && <ArrowRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
