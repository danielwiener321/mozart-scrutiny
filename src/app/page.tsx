"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Search,
  Brain,
  Route,
  Bug,
  FileText,
  BarChart3,
  Zap,
  Shield,
  Globe,
  ChevronDown,
  Check,
  ArrowRight,
  Star,
  Sparkles,
  Eye,
  GitBranch,
  Layers,
  MousePointerClick,
  Menu,
  X,
} from "lucide-react";

function useInView() {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return { ref, isVisible };
}

function FadeIn({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const { ref, isVisible } = useInView();
  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ${
        isVisible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-8"
      } ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

const features = [
  {
    icon: Brain,
    title: "Product Brain",
    description:
      "AI builds a deep knowledge graph of your product — every page, flow, and interaction pattern understood.",
  },
  {
    icon: Route,
    title: "Journey Mapping",
    description:
      "Automatically discovers and maps critical user journeys across your entire application.",
  },
  {
    icon: Bug,
    title: "Smart Findings",
    description:
      "AI-powered issue detection with severity scoring, categorization, and actionable recommendations.",
  },
  {
    icon: Eye,
    title: "Visual Audit",
    description:
      "Automated screenshots and visual regression detection catch UI inconsistencies humans miss.",
  },
  {
    icon: GitBranch,
    title: "Integrations",
    description:
      "Push findings directly to Linear, Jira, or GitHub Issues. Keep your workflow seamless.",
  },
  {
    icon: FileText,
    title: "PDF Reports",
    description:
      "Generate polished, shareable audit reports with executive summaries and detailed breakdowns.",
  },
];

const steps = [
  {
    number: "01",
    title: "Connect Your Product",
    description:
      "Enter your URL. Scrutiny crawls your site, building a comprehensive map of every page, component, and interaction.",
    icon: Globe,
  },
  {
    number: "02",
    title: "AI Analyzes Everything",
    description:
      "Our AI walks through user journeys, evaluates accessibility, usability heuristics, and design patterns against best practices.",
    icon: Sparkles,
  },
  {
    number: "03",
    title: "Get Actionable Results",
    description:
      "Receive prioritized findings with severity scores, screenshots, and specific recommendations you can act on immediately.",
    icon: BarChart3,
  },
];

const plans = [
  {
    name: "Starter",
    price: "0",
    period: "forever",
    description: "Perfect for trying out Scrutiny on a single project.",
    features: [
      "1 project",
      "3 audits per month",
      "Up to 50 pages crawled",
      "Basic findings report",
      "Community support",
    ],
    cta: "Get Started Free",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "49",
    period: "/month",
    description: "For teams who ship fast and care about UX quality.",
    features: [
      "Unlimited projects",
      "Unlimited audits",
      "Up to 500 pages per project",
      "Product Brain knowledge graph",
      "PDF report export",
      "Linear & Jira integration",
      "Audit comparison & trends",
      "Priority support",
    ],
    cta: "Start Pro Trial",
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    description: "For organizations with advanced security and scale needs.",
    features: [
      "Everything in Pro",
      "Unlimited pages",
      "SSO / SAML",
      "Custom integrations",
      "API access",
      "Dedicated account manager",
      "SLA guarantee",
      "On-premise option",
    ],
    cta: "Contact Sales",
    highlighted: false,
  },
];

const testimonials = [
  {
    quote:
      "Scrutiny found 47 usability issues in our checkout flow that we'd been blind to for months. Our conversion rate jumped 23% after fixing them.",
    author: "Sarah Chen",
    role: "Head of Product, Flowbase",
    avatar: "SC",
  },
  {
    quote:
      "We replaced our manual QA audit process entirely. What took our team 2 weeks now happens in 10 minutes with better coverage.",
    author: "Marcus Rivera",
    role: "VP Engineering, DataStack",
    avatar: "MR",
  },
  {
    quote:
      "The Product Brain feature is incredible. It actually understands our app's context and gives findings that make sense, not generic checklist items.",
    author: "Aisha Patel",
    role: "Design Lead, Craftwork",
    avatar: "AP",
  },
];

const faqs = [
  {
    question: "How does Scrutiny differ from manual UX audits?",
    answer:
      "Scrutiny combines AI-powered analysis with automated crawling to audit your entire product in minutes, not weeks. It catches issues humans often miss — like subtle accessibility violations, inconsistent interaction patterns, and edge-case flow breakdowns — while providing the same quality of actionable recommendations you'd expect from a senior UX consultant.",
  },
  {
    question: "What does the Product Brain actually do?",
    answer:
      "Product Brain builds a knowledge graph of your application — understanding pages, components, navigation patterns, and user flows. This context allows Scrutiny to provide findings that are specific to your product rather than generic best-practice checklists. It knows that your settings page links to billing, that your onboarding has 4 steps, and uses this understanding to find real issues.",
  },
  {
    question: "Can I use my own AI API keys?",
    answer:
      "Yes! Scrutiny supports Bring Your Own Key (BYOK) for OpenAI and Anthropic APIs. This gives you full control over costs and lets you use your existing enterprise agreements. You can configure API keys per-project in your project settings.",
  },
  {
    question: "How many pages can Scrutiny crawl?",
    answer:
      "The Starter plan supports up to 50 pages per project. Pro supports up to 500 pages, and Enterprise plans have no page limits. Most web applications are well within the Pro tier's limits.",
  },
  {
    question: "Does Scrutiny work with SPAs and dynamic content?",
    answer:
      "Absolutely. Scrutiny uses a real browser engine (Playwright) to crawl your site, so it handles JavaScript-rendered content, SPAs, client-side routing, and dynamic elements just like a real user would experience them.",
  },
  {
    question: "Can I integrate findings into my existing workflow?",
    answer:
      "Yes. Scrutiny integrates with Linear, Jira, and GitHub Issues out of the box. You can push individual findings or bulk-export entire audits directly into your project management tool with one click.",
  },
];

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      {/* Navbar */}
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-background/80 backdrop-blur-xl border-b border-border"
            : "bg-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                <Search className="w-4 h-4 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight">
                Scrutiny
              </span>
            </div>

            {/* Desktop nav */}
            <div className="hidden md:flex items-center gap-8">
              <a
                href="#features"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                How It Works
              </a>
              <a
                href="#pricing"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                Pricing
              </a>
              <a
                href="#faq"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                FAQ
              </a>
            </div>

            <div className="hidden md:flex items-center gap-3">
              <Link
                href="/login"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors px-4 py-2"
              >
                Log In
              </Link>
              <Link
                href="/signup"
                className="text-sm bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors font-medium"
              >
                Start Free
              </Link>
            </div>

            {/* Mobile menu button */}
            <button
              className="md:hidden p-2 text-muted-foreground hover:text-foreground"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-background/95 backdrop-blur-xl border-b border-border">
            <div className="px-4 py-4 space-y-3">
              <a
                href="#features"
                className="block text-sm text-muted-foreground hover:text-foreground"
                onClick={() => setMobileMenuOpen(false)}
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="block text-sm text-muted-foreground hover:text-foreground"
                onClick={() => setMobileMenuOpen(false)}
              >
                How It Works
              </a>
              <a
                href="#pricing"
                className="block text-sm text-muted-foreground hover:text-foreground"
                onClick={() => setMobileMenuOpen(false)}
              >
                Pricing
              </a>
              <a
                href="#faq"
                className="block text-sm text-muted-foreground hover:text-foreground"
                onClick={() => setMobileMenuOpen(false)}
              >
                FAQ
              </a>
              <div className="pt-3 border-t border-border flex gap-3">
                <Link
                  href="/login"
                  className="text-sm text-muted-foreground hover:text-foreground px-4 py-2"
                >
                  Log In
                </Link>
                <Link
                  href="/signup"
                  className="text-sm bg-primary text-primary-foreground px-4 py-2 rounded-lg font-medium"
                >
                  Start Free
                </Link>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Hero */}
      <section className="relative pt-32 pb-20 sm:pt-40 sm:pb-32 overflow-hidden">
        {/* Background gradients */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-[600px] h-[600px] rounded-full bg-blue-500/10 blur-[120px]" />
          <div className="absolute -bottom-40 -left-40 w-[600px] h-[600px] rounded-full bg-indigo-500/10 blur-[120px]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-blue-600/5 blur-[100px]" />
        </div>

        {/* Grid pattern overlay */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            <FadeIn>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-card/50 text-sm text-muted-foreground mb-8">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                AI-Powered UX Auditing
              </div>
            </FadeIn>

            <FadeIn delay={100}>
              <h1 className="text-4xl sm:text-5xl lg:text-7xl font-bold tracking-tight leading-[1.1] mb-6">
                Find every UX issue
                <br />
                <span className="bg-gradient-to-r from-blue-400 via-blue-500 to-indigo-500 bg-clip-text text-transparent">
                  before your users do
                </span>
              </h1>
            </FadeIn>

            <FadeIn delay={200}>
              <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
                Scrutiny is an AI agent that deeply understands your product,
                then conducts exhaustive UX audits — finding usability issues,
                accessibility gaps, and broken flows in minutes, not weeks.
              </p>
            </FadeIn>

            <FadeIn delay={300}>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  href="/signup"
                  className="group flex items-center gap-2 bg-primary text-primary-foreground px-8 py-3.5 rounded-xl text-base font-semibold hover:bg-primary/90 transition-all hover:shadow-lg hover:shadow-blue-500/25"
                >
                  Start Auditing Free
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <Link
                  href="/demo"
                  className="flex items-center gap-2 px-8 py-3.5 rounded-xl text-base font-medium border border-border hover:bg-card transition-colors"
                >
                  <Eye className="w-4 h-4" />
                  View Demo
                </Link>
              </div>
            </FadeIn>

            {/* Animated Demo Preview */}
            <FadeIn delay={500}>
              <div className="mt-16 sm:mt-20 relative">
                <div className="absolute -inset-4 bg-gradient-to-r from-blue-500/20 via-indigo-500/20 to-purple-500/20 rounded-2xl blur-2xl opacity-50" />
                <div className="relative rounded-xl border border-border bg-card overflow-hidden shadow-2xl shadow-black/50">
                  {/* Browser chrome */}
                  <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/30">
                    <div className="flex gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-red-500/60" />
                      <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
                      <div className="w-3 h-3 rounded-full bg-green-500/60" />
                    </div>
                    <div className="flex-1 flex justify-center">
                      <div className="px-4 py-1 rounded-md bg-muted/50 text-xs text-muted-foreground font-mono">
                        app.scrutiny.dev/dashboard
                      </div>
                    </div>
                  </div>
                  {/* Dashboard mockup */}
                  <div className="p-6 sm:p-8">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                      {[
                        {
                          label: "UX Health Score",
                          value: "73/100",
                          color: "text-yellow-400",
                        },
                        {
                          label: "Issues Found",
                          value: "47",
                          color: "text-red-400",
                        },
                        {
                          label: "Pages Audited",
                          value: "128",
                          color: "text-blue-400",
                        },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="bg-muted/30 rounded-lg p-4 border border-border/50"
                        >
                          <div className="text-xs text-muted-foreground mb-1">
                            {stat.label}
                          </div>
                          <div
                            className={`text-2xl font-bold ${stat.color}`}
                          >
                            {stat.value}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-3">
                      {[
                        {
                          severity: "Critical",
                          title: "Missing form labels on checkout page",
                          color: "bg-red-500",
                        },
                        {
                          severity: "Major",
                          title:
                            "Inconsistent button styles across navigation",
                          color: "bg-orange-500",
                        },
                        {
                          severity: "Minor",
                          title: "Low contrast text in footer links",
                          color: "bg-yellow-500",
                        },
                      ].map((finding) => (
                        <div
                          key={finding.title}
                          className="flex items-center gap-3 bg-muted/20 rounded-lg p-3 border border-border/30"
                        >
                          <div
                            className={`w-2 h-2 rounded-full ${finding.color} shrink-0`}
                          />
                          <div className="flex-1 min-w-0">
                            <span className="text-xs font-medium text-muted-foreground">
                              {finding.severity}
                            </span>
                            <p className="text-sm truncate">{finding.title}</p>
                          </div>
                          <MousePointerClick className="w-4 h-4 text-muted-foreground shrink-0" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Social Proof Bar */}
      <section className="border-y border-border bg-card/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <p className="text-center text-sm text-muted-foreground mb-6">
            Trusted by product teams at
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-4">
            {[
              "Vercel",
              "Supabase",
              "Linear",
              "Raycast",
              "Resend",
              "Cal.com",
            ].map((company) => (
              <span
                key={company}
                className="text-lg font-semibold text-muted-foreground/40 tracking-tight"
              >
                {company}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 sm:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeIn>
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
                Everything you need for
                <br />
                <span className="text-primary">world-class UX</span>
              </h2>
              <p className="text-muted-foreground text-lg">
                From automated crawling to AI-powered analysis, Scrutiny handles
                the entire audit lifecycle.
              </p>
            </div>
          </FadeIn>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, i) => (
              <FadeIn key={feature.title} delay={i * 100}>
                <div className="group relative p-6 rounded-xl border border-border bg-card hover:bg-card/80 transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                    <feature.icon className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 sm:py-32 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-card/50 to-transparent" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeIn>
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
                Three steps to
                <br />
                <span className="text-primary">better UX</span>
              </h2>
              <p className="text-muted-foreground text-lg">
                Go from zero to actionable UX insights in under 10 minutes.
              </p>
            </div>
          </FadeIn>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">
            {steps.map((step, i) => (
              <FadeIn key={step.number} delay={i * 150}>
                <div className="relative text-center lg:text-left">
                  {/* Connector line */}
                  {i < steps.length - 1 && (
                    <div className="hidden lg:block absolute top-12 left-[calc(50%+60px)] w-[calc(100%-60px)] h-px bg-gradient-to-r from-border to-transparent" />
                  )}
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 mb-6">
                    <step.icon className="w-7 h-7 text-primary" />
                  </div>
                  <div className="text-xs font-mono text-primary mb-2">
                    STEP {step.number}
                  </div>
                  <h3 className="text-xl font-semibold mb-3">{step.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 sm:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeIn>
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
                Simple, transparent pricing
              </h2>
              <p className="text-muted-foreground text-lg">
                Start free, upgrade when you need more. No hidden fees, no
                surprises.
              </p>
            </div>
          </FadeIn>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {plans.map((plan, i) => (
              <FadeIn key={plan.name} delay={i * 100}>
                <div
                  className={`relative rounded-xl border p-8 flex flex-col ${
                    plan.highlighted
                      ? "border-primary bg-gradient-to-b from-primary/10 to-card shadow-lg shadow-primary/10"
                      : "border-border bg-card"
                  }`}
                >
                  {plan.highlighted && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-primary text-primary-foreground text-xs font-semibold rounded-full">
                      Most Popular
                    </div>
                  )}
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold mb-2">{plan.name}</h3>
                    <div className="flex items-baseline gap-1">
                      {plan.price !== "Custom" && (
                        <span className="text-sm text-muted-foreground">$</span>
                      )}
                      <span className="text-4xl font-bold">{plan.price}</span>
                      <span className="text-sm text-muted-foreground">
                        {plan.period}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-2">
                      {plan.description}
                    </p>
                  </div>
                  <ul className="space-y-3 mb-8 flex-1">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-3 text-sm"
                      >
                        <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={plan.name === "Enterprise" ? "#" : "/signup"}
                    className={`block text-center py-3 rounded-lg font-medium text-sm transition-colors ${
                      plan.highlighted
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : "bg-muted hover:bg-muted/80 text-foreground"
                    }`}
                  >
                    {plan.cta}
                  </Link>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 sm:py-32 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-card/50 to-transparent" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeIn>
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
                Loved by product teams
              </h2>
              <p className="text-muted-foreground text-lg">
                See what teams are saying about Scrutiny.
              </p>
            </div>
          </FadeIn>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((testimonial, i) => (
              <FadeIn key={testimonial.author} delay={i * 100}>
                <div className="p-6 rounded-xl border border-border bg-card">
                  <div className="flex gap-1 mb-4">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <Star
                        key={j}
                        className="w-4 h-4 fill-yellow-500 text-yellow-500"
                      />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed mb-6">
                    &ldquo;{testimonial.quote}&rdquo;
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-xs font-bold text-white">
                      {testimonial.avatar}
                    </div>
                    <div>
                      <div className="text-sm font-medium">
                        {testimonial.author}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {testimonial.role}
                      </div>
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Comparison Table */}
      <section id="compare" className="py-20 sm:py-32">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeIn>
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
                Scrutiny vs. the alternatives
              </h2>
              <p className="text-muted-foreground text-lg">
                See how Scrutiny compares to manual audits and generic accessibility scanners.
              </p>
            </div>
          </FadeIn>

          <FadeIn delay={100}>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-card">
                    <th className="text-left p-4 font-medium text-muted-foreground">Feature</th>
                    <th className="p-4 font-semibold text-primary text-center">Scrutiny</th>
                    <th className="p-4 font-medium text-muted-foreground text-center">Manual Audit</th>
                    <th className="p-4 font-medium text-muted-foreground text-center">A11y Scanners</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[
                    { feature: "Full UX audit coverage", scrutiny: true, manual: true, scanner: false },
                    { feature: "Accessibility checks", scrutiny: true, manual: true, scanner: true },
                    { feature: "User journey analysis", scrutiny: true, manual: true, scanner: false },
                    { feature: "AI-powered insights", scrutiny: true, manual: false, scanner: false },
                    { feature: "Product knowledge graph", scrutiny: true, manual: false, scanner: false },
                    { feature: "Automated screenshots", scrutiny: true, manual: false, scanner: false },
                    { feature: "Results in minutes", scrutiny: true, manual: false, scanner: true },
                    { feature: "Continuous monitoring", scrutiny: true, manual: false, scanner: true },
                    { feature: "Issue tracker integration", scrutiny: true, manual: false, scanner: false },
                    { feature: "PDF report export", scrutiny: true, manual: true, scanner: false },
                  ].map((row) => (
                    <tr key={row.feature} className="hover:bg-card/50 transition-colors">
                      <td className="p-4 font-medium">{row.feature}</td>
                      <td className="p-4 text-center">
                        {row.scrutiny ? (
                          <Check className="w-5 h-5 text-green-500 mx-auto" />
                        ) : (
                          <X className="w-5 h-5 text-zinc-600 mx-auto" />
                        )}
                      </td>
                      <td className="p-4 text-center">
                        {row.manual ? (
                          <Check className="w-5 h-5 text-green-500 mx-auto" />
                        ) : (
                          <X className="w-5 h-5 text-zinc-600 mx-auto" />
                        )}
                      </td>
                      <td className="p-4 text-center">
                        {row.scanner ? (
                          <Check className="w-5 h-5 text-green-500 mx-auto" />
                        ) : (
                          <X className="w-5 h-5 text-zinc-600 mx-auto" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 sm:py-32">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeIn>
            <div className="text-center mb-16">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
                Frequently asked questions
              </h2>
              <p className="text-muted-foreground text-lg">
                Everything you need to know about Scrutiny.
              </p>
            </div>
          </FadeIn>

          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <FadeIn key={i} delay={i * 50}>
                <div className="border border-border rounded-xl overflow-hidden">
                  <button
                    className="w-full flex items-center justify-between p-5 text-left hover:bg-card/50 transition-colors"
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  >
                    <span className="text-sm font-medium pr-4">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-200 ${
                        openFaq === i ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <div
                    className={`overflow-hidden transition-all duration-200 ${
                      openFaq === i ? "max-h-96" : "max-h-0"
                    }`}
                  >
                    <div className="px-5 pb-5 text-sm text-muted-foreground leading-relaxed">
                      {faq.answer}
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 sm:py-32 relative">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full bg-blue-500/10 blur-[120px]" />
        </div>
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <FadeIn>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-6">
              Ready to ship
              <br />
              <span className="bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
                better experiences?
              </span>
            </h2>
            <p className="text-lg text-muted-foreground max-w-xl mx-auto mb-10">
              Join hundreds of product teams using Scrutiny to find and fix UX
              issues before they impact users.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/signup"
                className="group flex items-center gap-2 bg-primary text-primary-foreground px-8 py-3.5 rounded-xl text-base font-semibold hover:bg-primary/90 transition-all hover:shadow-lg hover:shadow-blue-500/25"
              >
                Get Started Free
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <span className="text-sm text-muted-foreground">
                No credit card required
              </span>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                  <Search className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="font-bold">Scrutiny</span>
              </div>
              <p className="text-sm text-muted-foreground">
                AI-powered UX auditing
                <br />
                for modern product teams.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-4">Product</h4>
              <ul className="space-y-2">
                <li>
                  <a
                    href="#features"
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Features
                  </a>
                </li>
                <li>
                  <a
                    href="#pricing"
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Pricing
                  </a>
                </li>
                <li>
                  <a
                    href="#faq"
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    FAQ
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-4">Company</h4>
              <ul className="space-y-2">
                <li>
                  <span className="text-sm text-muted-foreground">About</span>
                </li>
                <li>
                  <span className="text-sm text-muted-foreground">Blog</span>
                </li>
                <li>
                  <span className="text-sm text-muted-foreground">Careers</span>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-4">Legal</h4>
              <ul className="space-y-2">
                <li>
                  <span className="text-sm text-muted-foreground">Privacy</span>
                </li>
                <li>
                  <span className="text-sm text-muted-foreground">Terms</span>
                </li>
                <li>
                  <span className="text-sm text-muted-foreground">Security</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-border pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} Scrutiny. All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">
                Built with Next.js & Supabase
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
