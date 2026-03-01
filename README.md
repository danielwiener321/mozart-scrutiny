# Scrutiny — AI UX Auditor

AI-powered UX auditing for modern product teams. Scrutiny deeply understands your product, then conducts exhaustive UX audits — finding usability issues, accessibility gaps, and broken flows in minutes.

## Tech Stack

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **Database & Auth:** [Supabase](https://supabase.com/)
- **UI Primitives:** [Radix UI](https://radix-ui.com/)
- **Charts:** [Recharts](https://recharts.org/)
- **Icons:** [Lucide](https://lucide.dev/)
- **Crawling:** Playwright, Cheerio
- **PDF Generation:** jsPDF
- **Deployment:** [Vercel](https://vercel.com/)

## Architecture

```
src/
├── app/
│   ├── (auth)/              # Auth pages (login, signup, forgot-password)
│   ├── api/                 # API routes (crawl, audits, integrations)
│   ├── dashboard/           # Authenticated app (projects, audits, settings)
│   │   ├── projects/        # Project CRUD, detail views
│   │   │   └── [id]/        # Per-project: audits, findings, journeys, knowledge
│   │   ├── integrations/    # Linear, Jira, GitHub integrations
│   │   └── settings/        # User settings, notifications
│   ├── reports/             # PDF report generation
│   ├── layout.tsx           # Root layout with SEO
│   └── page.tsx             # Landing page
├── lib/
│   └── supabase/            # Supabase client (browser, server, middleware)
└── middleware.ts             # Auth middleware
```

### Key Features

- **Product Brain** — AI-powered knowledge graph that understands your product's pages, flows, and patterns
- **Automated Crawling** — Playwright-based crawling with JavaScript rendering support
- **Journey Mapping** — Auto-discovers and maps critical user journeys
- **Smart Findings** — AI-generated issues with severity scoring and actionable recommendations
- **Audit Comparison** — Track UX health over time with trend charts and diff views
- **PDF Reports** — Export polished audit reports with executive summaries
- **Integrations** — Push findings to Linear, Jira, or GitHub Issues
- **BYOK** — Bring Your Own API Key for OpenAI or Anthropic

## Getting Started

### Prerequisites

- Node.js 18+
- npm, yarn, pnpm, or bun
- A [Supabase](https://supabase.com/) project

### Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/your-org/scrutiny.git
   cd scrutiny
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables**

   ```bash
   cp .env.example .env.local
   ```

   Edit `.env.local` and fill in your Supabase credentials. See `.env.example` for all available options.

4. **Set up the database**

   Create the following tables in your Supabase project:

   - `projects` — User projects with URLs and settings
   - `audits` — Audit runs with scores and status
   - `findings` — Individual UX issues found during audits
   - `journeys` — User journey definitions
   - `journey_steps` — Steps within each journey
   - `knowledge_items` — Product Brain knowledge graph entries
   - `crawl_jobs` — Background crawl job tracking

5. **Run the dev server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

### Build

```bash
npm run build
```

### Deploy to Vercel

The project is pre-configured for Vercel deployment. Connect your repository and add the environment variables from `.env.example` in the Vercel dashboard.

```bash
npx vercel
```

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anonymous key |
| `NEXT_PUBLIC_APP_URL` | Production | Public app URL for OAuth & meta tags |
| `GITHUB_CLIENT_ID` | No | GitHub OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | No | GitHub OAuth app client secret |

## License

Private — All rights reserved.
