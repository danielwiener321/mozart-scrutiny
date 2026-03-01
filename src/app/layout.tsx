import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { ErrorBoundary } from "@/components/error-boundary";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Scrutiny — AI UX Auditor",
    template: "%s | Scrutiny",
  },
  description:
    "AI-powered UX auditing for modern product teams. Scrutiny deeply understands your product, then finds usability issues, accessibility gaps, and broken flows in minutes.",
  keywords: [
    "UX audit",
    "AI UX",
    "usability testing",
    "accessibility audit",
    "UX analysis",
    "product analytics",
    "user experience",
    "automated testing",
    "design review",
    "heuristic evaluation",
  ],
  authors: [{ name: "Scrutiny" }],
  creator: "Scrutiny",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://scrutiny.dev"
  ),
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Scrutiny",
    title: "Scrutiny — AI UX Auditor",
    description:
      "AI-powered UX auditing for modern product teams. Find every usability issue before your users do.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Scrutiny — AI UX Auditor",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Scrutiny — AI UX Auditor",
    description:
      "AI-powered UX auditing for modern product teams. Find every usability issue before your users do.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              name: "Scrutiny",
              description:
                "AI-powered UX auditing tool that deeply understands your product, then conducts exhaustive UX audits.",
              applicationCategory: "DeveloperApplication",
              operatingSystem: "Web",
              offers: [
                {
                  "@type": "Offer",
                  name: "Starter",
                  price: "0",
                  priceCurrency: "USD",
                },
                {
                  "@type": "Offer",
                  name: "Pro",
                  price: "49",
                  priceCurrency: "USD",
                  billingIncrement: "P1M",
                },
              ],
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: "4.9",
                ratingCount: "127",
              },
            }),
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#18181b",
              border: "1px solid #27272a",
              color: "#fafafa",
            },
          }}
        />
      </body>
    </html>
  );
}
