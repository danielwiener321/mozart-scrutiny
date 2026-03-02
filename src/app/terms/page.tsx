import Link from "next/link";

export const metadata = {
  title: "Terms of Service — Scrutiny",
  description: "Terms of service for Scrutiny AI UX Auditor.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="mb-8">
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            ← Back to Scrutiny
          </Link>
        </div>
        <h1 className="text-3xl font-bold mb-4">Terms of Service</h1>
        <p className="text-muted-foreground text-sm mb-8">Last updated: March 2026</p>

        <div className="prose prose-invert max-w-none space-y-6 text-muted-foreground">
          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">1. Acceptance of Terms</h2>
            <p>By accessing or using Scrutiny, you agree to be bound by these Terms of Service. If you do not agree, do not use the service.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">2. Use of Service</h2>
            <p>Scrutiny is an AI-powered UX auditing tool. You may only audit websites you own or have permission to audit. You may not use Scrutiny for any unlawful purpose or to violate any person's rights.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">3. Accounts</h2>
            <p>You are responsible for maintaining the security of your account and for all activity that occurs under it. Notify us immediately of any unauthorized access at <a href="mailto:hello@scrutiny.dev" className="text-foreground underline">hello@scrutiny.dev</a>.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">4. AppSumo Lifetime Deals</h2>
            <p>AppSumo lifetime deal purchases are subject to AppSumo's refund policy. Credits granted under lifetime deals are non-transferable and tied to your account.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">5. Disclaimer</h2>
            <p>Scrutiny is provided "as is." AI-generated audit results are for informational purposes only and do not constitute professional accessibility or legal advice. We do not guarantee the accuracy or completeness of audit results.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">6. Limitation of Liability</h2>
            <p>To the maximum extent permitted by law, Scrutiny shall not be liable for any indirect, incidental, or consequential damages arising from use of the service.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">7. Changes to Terms</h2>
            <p>We may update these terms from time to time. Continued use of the service after changes constitutes acceptance of the new terms.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-2">8. Contact</h2>
            <p>Questions? Email <a href="mailto:hello@scrutiny.dev" className="text-foreground underline">hello@scrutiny.dev</a>.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
