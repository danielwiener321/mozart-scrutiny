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
- **Onboarding Wizard** — Guided 3-step setup: add product URL, connect GitHub, add API key
- **Demo Mode** — View a realistic demo audit with 23 findings to see value before signing up
- **Command Palette** — Press Cmd+K to quickly navigate pages, search projects, and run actions
- **Toast Notifications** — Sonner-powered toast feedback for all success/error states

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

3. **Create a Supabase project**

   1. Go to [supabase.com](https://supabase.com/) and sign in (or create an account).
   2. Click **New Project** and choose your organization.
   3. Enter a project name (e.g., `scrutiny`), set a database password, and select a region close to your users.
   4. Wait for the project to finish provisioning (~1 minute).
   5. Once ready, go to **Project Settings → API** to find your credentials:
      - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
      - **anon / public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
      - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY` (keep this secret — never expose it client-side)

4. **Configure environment variables**

   ```bash
   cp .env.example .env.local
   ```

   Edit `.env.local` and fill in your Supabase credentials:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIs...
   ```

   See `.env.example` for all available options including GitHub OAuth credentials.

5. **Set up the database**

   Run the SQL migrations in your Supabase project's SQL Editor (**SQL Editor → New Query**). The migrations create the following tables:

   - `projects` — User projects with URLs and settings
   - `audits` — Audit runs with scores and status
   - `findings` — Individual UX issues found during audits
   - `journeys` — User journey definitions
   - `journey_steps` — Steps within each journey
   - `knowledge_items` — Product Brain knowledge graph entries
   - `crawl_jobs` — Background crawl job tracking
   - `llm_keys` — Encrypted user API keys (BYOK)
   - `integrations` — External service connections (GitHub, Linear)

   Migration files are located in `supabase/migrations/` (if available) or can be generated from the table schemas described in the codebase.

6. **Enable authentication**

   In your Supabase dashboard:
   - Go to **Authentication → Providers**
   - Enable **Email** (enabled by default)
   - Optionally enable **GitHub** and **Google** OAuth providers with your client IDs/secrets

7. **Run the dev server**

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
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL (from Project Settings → API) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anonymous/public key (from Project Settings → API) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key — server-side only, never expose client-side |
| `NEXT_PUBLIC_APP_URL` | Production | Public app URL for OAuth redirects & meta tags |
| `GITHUB_CLIENT_ID` | No | GitHub OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | No | GitHub OAuth app client secret |

## License

Private — All rights reserved.
