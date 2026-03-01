# UX Auditor — Product Spec

## One-Liner
AI agent that deeply understands your product (via docs, code, PM tools), then controls a real browser to conduct exhaustive UX audits — and files the issues for you.

## Why This Wins

### The Insight
Nobody is doing **"AI that actually USES your product and tells you what sucks."**

Existing tools fall into two camps:
- **Passive analyzers** (Lighthouse, axe, PageSpeed) — check static rules, no actual usage
- **Human-dependent** (UserTesting, Maze) — expensive, slow, inconsistent, not exhaustive

This is **neither**. It's an AI that builds a deep understanding of what your product is supposed to do, then systematically uses it like a real user — catching everything from broken flows to confusing UX to accessibility violations.

### Competitive Landscape
| Tool | What it does | What it misses |
|------|-------------|----------------|
| Hotjar/FullStory | Records real user sessions | Passive — only sees what users do, not what they CAN'T do |
| Lighthouse/axe | Accessibility/perf audits | Static analysis only — never clicks anything |
| QA Wolf/Testim | Test automation | Tests what you TOLD it to test — no discovery |
| Maze/UserTesting | Human UX testing | $$$, slow, limited coverage |
| **This product** | **AI uses your product end-to-end** | **—** |

### AppSumo Fit
- **BYOK model** — users bring their own OpenAI/Anthropic keys. We pay $0 for AI inference.
- **Browser sessions** = only real cost, easily tiered
- **Agency goldmine** — every agency managing client products needs this. 10 clients = 10 codes.
- **Recurring value** — re-audit after every sprint/release
- **Emotional hook** — "Your product has 47 UX issues. Here they are." Instant value demo.

---

## How It Works (5 Phases)

### Phase 1: Product Knowledge Ingestion
Before the AI touches a browser, it builds a **"Product Brain"** — a structured understanding of the product.

**Sources:**
1. **Website crawl** — Spider the entire site. Extract: navigation structure, page purposes, CTAs, forms, feature descriptions, pricing tiers, docs
2. **GitHub integration** — Read: README, docs/, recent PRs (last 90 days), open issues, folder structure. Understand: what's being built, what's broken, tech stack
3. **Linear/Jira integration** — Read: current sprint, backlog, completed issues, roadmap. Understand: intended features, known bugs, priorities
4. **Manual uploads** — PRDs, design files (Figma links → screenshots), user personas, analytics exports
5. **API docs** — If the product has an API, ingest OpenAPI/Swagger specs

**Output:** Structured product knowledge graph:
- Feature inventory (what the product does)
- User types/personas (who uses it)
- Expected user journeys (how they use it)
- Known issues (from PM tools)
- Technical constraints (from codebase)

### Phase 2: User Journey Generation
The AI generates comprehensive user journeys based on the Product Brain.

**Auto-generated journeys:**
- First-time visitor → signup → onboarding → first value moment
- Returning user → login → primary workflow → outcome
- Settings/account management flows
- Error/edge case paths (wrong password, expired session, empty states)
- Billing/upgrade/downgrade flows
- Search/discovery flows
- Mobile equivalents of all above

**User can:**
- Edit auto-generated journeys
- Create custom journeys from scratch
- Import journeys from test scripts (Playwright/Cypress)
- Mark journeys as critical (higher priority in audits)
- Define personas that affect journey execution (admin vs. free user vs. enterprise)

**Journey format:**
```yaml
name: "New User Onboarding"
persona: "Free trial user"
priority: critical
steps:
  - action: "Navigate to homepage"
    expect: "Clear value prop, visible signup CTA"
  - action: "Click signup"
    expect: "Clean form, minimal fields, social auth options"
  - action: "Complete signup with email"
    expect: "Confirmation, smooth redirect to app"
  - action: "Experience onboarding"
    expect: "Guided tour or clear first action"
  - action: "Reach first value moment"
    expect: "User accomplishes primary task within 2 minutes"
```

### Phase 3: Browser-Controlled Audit Execution
The AI agent controls a real browser (Playwright) and executes each journey.

**At every step, the agent evaluates:**

#### Functional
- Does the action work? (button clickable, form submits, page loads)
- Does the result match expectations?
- Are there JavaScript errors in console?
- Do API calls succeed? (network tab monitoring)
- Are there broken links/images?

#### UX Heuristics (Nielsen's 10 + Extended)
1. **Visibility of system status** — Loading indicators, progress bars, feedback after actions
2. **Match between system and real world** — Language clarity, familiar patterns, logical hierarchy
3. **User control and freedom** — Undo, back, cancel, escape hatches
4. **Consistency and standards** — Same patterns across pages, platform conventions followed
5. **Error prevention** — Validation, confirmations for destructive actions, smart defaults
6. **Recognition over recall** — Clear labels, visible options, contextual help
7. **Flexibility and efficiency** — Keyboard shortcuts, bulk actions, customization
8. **Aesthetic and minimalist design** — Information density, visual noise, focus
9. **Error recovery** — Clear error messages, suggested fixes, no dead ends
10. **Help and documentation** — Tooltips, docs links, onboarding cues

#### Accessibility (WCAG 2.2 AA)
- Color contrast ratios
- Keyboard navigation (tab order, focus indicators)
- Screen reader compatibility (ARIA labels, semantic HTML)
- Touch target sizes (mobile)
- Alt text on images
- Form label associations

#### Performance
- Page load time (FCP, LCP, TTI)
- Interaction responsiveness (INP)
- Layout shifts (CLS)
- Asset sizes and optimization

#### Visual/Design
- Responsive behavior (test at 3+ breakpoints)
- Visual consistency (spacing, typography, colors)
- Empty states
- Loading states
- Error states

### Phase 4: Issue Generation & Export
Every finding becomes a structured, actionable issue.

**Issue format:**
```markdown
## [UX-047] Signup form doesn't show password requirements until after submission

**Severity:** Major
**Heuristic:** Error Prevention (#5)
**Journey:** New User Onboarding → Step 3
**Page:** /signup

### What Happened
User entered password "test123", submitted form. Error appeared: "Password must be 8+ characters with uppercase and special character." No requirements were shown before submission.

### Expected
Password requirements visible before/during typing (inline validation, requirements checklist).

### Screenshot
[auto-captured screenshot of the error state]

### Video
[5-second clip of the interaction]

### Steps to Reproduce
1. Navigate to /signup
2. Fill in email field
3. Enter short password
4. Click "Create Account"
5. Observe: error message appears only after submission

### Suggested Fix
Add real-time password validation with visible requirements checklist that updates as user types. Reference: Stripe's signup form pattern.

### Technical Context
- Form component: `src/components/auth/SignupForm.tsx` (from GitHub)
- Related Linear issue: PRO-142 "Improve form validation" (backlog)
```

**Export destinations:**
- **Linear** — Creates issues with labels, priority, project assignment
- **Jira** — Creates tickets with components, priority, sprint assignment
- **GitHub Issues** — With labels, milestone assignment
- **CSV/PDF** — For stakeholders, presentations
- **Notion** — Formatted page with all findings
- **Slack** — Summary post with top findings

### Phase 5: Dashboard & Reporting

**Audit Dashboard:**
- Overall UX Health Score (0-100, weighted by severity)
- Breakdown by category: Functional, UX, Accessibility, Performance, Visual
- Issue severity distribution (critical/major/minor/cosmetic)
- Journey pass/fail rates
- Top 5 most impactful issues
- Comparison vs. previous audit (trend line)

**Journey Replay:**
- Watch the AI's browser session as a video
- Click into any moment to see the AI's analysis
- Side-by-side: what happened vs. what should have happened

**Reports:**
- Executive summary (1-pager for stakeholders)
- Detailed technical report (for dev team)
- Accessibility compliance report (for legal/compliance)
- Competitive benchmark (audit competitor products too)

---

## Pricing Tiers (AppSumo LTD)

| | Tier 1 ($69) | Tier 2 ($139) | Tier 3 ($209) |
|---|---|---|---|
| Projects | 1 | 5 | Unlimited |
| Audits/month | 3 | 15 | Unlimited |
| Journeys/project | 10 | 50 | Unlimited |
| Integrations | GitHub only | All (Linear, Jira, GitHub, Notion) | All + API access |
| Browser minutes/mo | 60 | 300 | 1,000 |
| Team members | 1 | 5 | Unlimited |
| White-label reports | ❌ | ❌ | ✅ |
| Competitive audits | ❌ | ✅ | ✅ |
| Priority support | ❌ | ❌ | ✅ |

**BYOK required** — users provide their own LLM API key (OpenAI, Anthropic, Google).
**Browser sessions** = main infrastructure cost. Playwright sessions on containerized infra.

---

## Technical Architecture

### Stack
- **Frontend:** Next.js 16 + React 19 + Tailwind CSS v4 + shadcn/ui
- **Backend:** Next.js API routes + Supabase Edge Functions
- **Database:** Supabase (Postgres) — projects, audits, issues, journeys, knowledge graphs
- **Auth:** Supabase Auth (email + Google + GitHub SSO)
- **Browser Engine:** Playwright in Docker containers (managed pool)
- **AI Layer:** BYOK — route to user's preferred LLM via unified adapter
- **File Storage:** Supabase Storage (screenshots, videos, reports)
- **Job Queue:** Supabase + pg_cron for audit scheduling, or BullMQ/Redis
- **Deploy:** Vercel (frontend) + Railway/Fly.io (browser containers)

### Key Technical Challenges

1. **Browser session management** — Need a pool of Playwright containers that can spin up/down. Each audit = 1 browser session, potentially 10-30 minutes. Options: Browserbase, Browserless.io, self-hosted on Fly.io.

2. **AI vision + DOM analysis** — The AI needs BOTH visual understanding (screenshots) AND DOM access. Screenshot for visual/design issues, DOM for accessibility/technical issues. Use multimodal LLM (GPT-4o, Claude) for visual + structured DOM extraction for technical.

3. **Product Brain knowledge graph** — Crawled data needs to be chunked, embedded, and retrievable. Supabase pgvector for embeddings. Structured extraction for features/flows.

4. **Cost control** — Browser minutes are real cost. Need hard caps per tier. Optimize by: reusing sessions, parallel page analysis, caching crawl results.

5. **Reliability** — Browser automation is inherently flaky. Need: retry logic, timeout handling, graceful degradation, human-in-the-loop for auth flows (user logs in, then AI takes over).

### Database Schema (Core)
```sql
-- Projects
projects (id, user_id, name, url, github_repo, linear_team, jira_project, created_at)

-- Product Brain
knowledge_items (id, project_id, source, type, content, embedding, metadata, created_at)

-- User Journeys
journeys (id, project_id, name, persona, priority, steps_json, auto_generated, created_at)

-- Audits
audits (id, project_id, status, started_at, completed_at, score, summary, config_json)

-- Issues/Findings
findings (id, audit_id, journey_id, step_index, severity, category, title, description, 
          screenshot_url, video_url, suggested_fix, heuristic, exported_to, created_at)

-- Integrations
integrations (id, project_id, provider, access_token_encrypted, config_json, created_at)

-- BYOK Keys
llm_keys (id, user_id, provider, api_key_encrypted, created_at)
```

---

## Development Phases

### Week 1: Foundation
- Project setup (Next.js + Supabase + Vercel)
- Auth + onboarding flow
- Project creation + URL input
- Basic web crawler (spider site, extract structure)
- BYOK key management UI
- Database schema + migrations

### Week 2: Product Brain + Journeys
- GitHub integration (OAuth + repo reading)
- Linear integration (OAuth + project reading)
- Knowledge graph builder (crawl → extract → embed)
- Auto journey generation from Product Brain
- Journey editor UI (drag/drop steps, edit expectations)

### Week 3: Audit Engine
- Playwright container setup (Browserbase or self-hosted)
- Audit execution engine (journey → browser steps)
- AI evaluation at each step (screenshot + DOM → findings)
- Finding generation with screenshots/videos
- Real-time audit progress UI (watch the AI work)

### Week 4: Issues + Dashboard + Polish
- Export to Linear/Jira/GitHub
- Dashboard with UX score + charts
- PDF/CSV report generation
- Re-audit comparison
- Tier enforcement + usage tracking
- Landing page + AppSumo listing copy

---

## What Makes This 10x Better Than Alternatives

1. **It actually USES your product** — not just scanning HTML or checking lighthouse scores
2. **Context-aware** — knows what the product SHOULD do (from code + PM tools + docs)
3. **Exhaustive** — tests edge cases, error states, empty states that humans skip
4. **Actionable output** — not a generic "improve your UX" report. Specific issues, screenshots, steps to reproduce, suggested fixes
5. **Integrated** — findings go straight into your workflow (Linear/Jira/GitHub)
6. **Continuous** — re-audit every sprint. Track UX health over time.
7. **BYOK** — sustainable LTD pricing because users bring their own AI costs
8. **Competitive audits** — audit your competitor's product too. See where you're better/worse.

## Name Candidates
- **Scrutiny** — implies deep examination
- **UXPilot** — AI pilots through your product
- **Argus** — mythological all-seeing giant (100 eyes)
- **Proddy** — product buddy
- **PageAgent** — the agent that tests your pages
