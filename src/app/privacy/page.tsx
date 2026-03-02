import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — Scrutiny",
  description: "Privacy policy for Scrutiny AI UX Auditor.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="mb-8">
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            ← Back to Scrutiny
          </Link>
        </div>
        <h1 className="text-3xl font-bold mb-4">Privacy Policy</h1>
        <p className="text-muted-foreground text-sm mb-8">Last updated: March 2026</p>

        <div className="prose prose-invert max-w-none space-y-6 text-muted-foreground">
          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">1. Information We Collect</h2>
            <p>We collect information you provide directly to us, such as your email address when you create an account. We also collect usage data including the URLs you submit for auditing and the audit results generated.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">2. How We Use Your Information</h2>
            <p>We use your information to provide and improve the Scrutiny service, process your audits, send you service-related communications, and comply with legal obligations.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">3. Data Storage</h2>
            <p>Your data is stored securely using Supabase (PostgreSQL). We do not sell your personal data to third parties. Audit results are stored and associated with your account only.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">4. Third-Party Services</h2>
            <p>Scrutiny uses Anthropic Claude for AI-powered audit analysis. When you run an audit, the relevant page content is sent to Anthropic's API for analysis. Please review Anthropic's privacy policy at <a href="https://www.anthropic.com/privacy" className="text-foreground underline" target="_blank" rel="noreferrer">anthropic.com/privacy</a>.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">5. Your Rights</h2>
            <p>You may request deletion of your account and associated data at any time by contacting us at <a href="mailto:hello@scrutiny.dev" className="text-foreground underline">hello@scrutiny.dev</a>.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">6. Contact</h2>
            <p>Questions about this policy? Email us at <a href="mailto:hello@scrutiny.dev" className="text-foreground underline">hello@scrutiny.dev</a>.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
