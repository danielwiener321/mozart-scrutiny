# Scrutiny Simplification Plan

## Problem
Too many manual steps. User has to: create project → enter URL → crawl → extract features → generate journeys → run audit → view findings. That's 6 clicks minimum before any value.

## Design Principle
**URL in, findings out.** Everything else is progressive enhancement.

## New User Flow

### Core Flow (1 step)
1. User enters URL (homepage or signup)
2. System does EVERYTHING automatically:
   - Creates project (if needed)
   - Crawls site
   - Extracts knowledge/features
   - Generates journeys (top 3 by priority)
   - Runs audit on those journeys
   - Shows findings

User sees a progress bar: "Crawling... → Analyzing... → Auditing... → Done"

### API/MCP equivalent
```
POST /api/v1/audits { "url": "https://example.com" }
→ { "auditId": "...", "status": "running" }

GET /api/v1/audits/:id
→ { "status": "complete", "findings": [...], "score": 73 }
```

One call to start. One call to check results. That's it.

### Progressive Enhancement (optional, after first audit)
- Connect GitHub/Linear/Jira → enriches knowledge graph, auto-triggers re-audit
- Edit journeys → customize what gets audited
- View knowledge → see what the AI understands about your product
- Compare audits → track improvement over time
- Export → PDF, CSV, push to issue tracker

## Architecture Changes

### 1. Unified "run" endpoint
New: `POST /api/v1/run` or simplify `POST /api/v1/audits`
- Accepts just `{ url }` 
- Finds or creates project for that URL
- Chains: crawl → extract → journeys → audit
- Returns audit ID for polling
- SSE stream for real-time progress

### 2. Smart project matching
- If URL domain matches existing project → reuse it
- If not → create new project automatically
- No manual "create project" step required

### 3. Auto-pipeline
New service: `src/lib/services/pipeline-service.ts`
```typescript
export async function runFullPipeline(params: {
  url: string;
  supabase: any;
  provider: string;
  apiKey: string;
  userId: string;
  onProgress?: (stage: string, detail: string) => void;
}): Promise<{ projectId: string; auditId: string; findings: Finding[] }>
```

This orchestrates: crawl → extract → journeys → audit in sequence.

### 4. Journey dedup (built into pipeline)
Before generating journeys, check existing:
- Hash: `sha256(name.toLowerCase() + persona.toLowerCase() + steps.map(s => s.action).join('|'))`
- If similar journey exists (same hash), skip
- Pass existing journeys as context to LLM so it generates only NEW ones

### 5. Integration sync strategy (built into pipeline)
When integration connected:
- Record `last_synced_at` in integrations table
- On sync: only fetch items modified since last sync
- On knowledge insert: hash content, skip if identical hash exists
- Auto-trigger lightweight re-analysis after sync

### 6. Simplify dashboard
Current: Overview | Knowledge | Journeys | Audits | Findings | Integrations | Settings
New: **Results** | Brain | Settings

- **Results** = latest audit findings + score + journey results (the main thing)
- **Brain** = knowledge + journeys + integrations (the "how we understand your product" view)
- **Settings** = API keys, project config, auth config

## What Gets Removed/Hidden
- "Extract Features" button → automatic
- "Generate Journeys" button → automatic (with manual override in Brain tab)
- "Generate Summary" button → automatic
- Separate "Audits" list page → replaced by Results showing latest + history toggle
- "New Project" page → replaced by URL input on dashboard home

## MCP Tools (after simplification)

```
scrutiny.audit(url) → { auditId }
scrutiny.getResults(auditId) → { findings, score, journeys }
scrutiny.listProjects() → [{ id, url, lastAuditScore }]
scrutiny.connectIntegration(projectId, provider, token) → { synced: true }
scrutiny.getFindings(projectId, { severity?, category? }) → [findings]
```

5 tools. Simple, composable, obvious.
