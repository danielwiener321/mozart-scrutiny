# Scrutiny UX Audit — March 1, 2026

Tested by Wolfgang via browser automation. Fresh account created, every feature tested.

## Critical Issues (Blockers)

### 🔴 C1: Adding API key kicks user to landing page
- **Where:** Settings → API Keys → Click "Add" for any provider
- **What happens:** User gets redirected to the marketing homepage. Session appears lost.
- **Impact:** BLOCKS the entire product. Without an API key, no AI features work. This is the #1 blocker.
- **Root cause:** Likely a middleware redirect issue or the key form dialog triggers a navigation instead of a modal.

### 🔴 C2: Crawl Status shows "Not started" after successful crawl
- **Where:** Project Overview → Crawl Status section
- **What happens:** Status badge says "Not started" even though "Crawled 50 pages successfully" message shows below
- **Impact:** Confusing — user doesn't know if crawl worked. Status field never updates in the DB.

### 🔴 C3: Audit timeout (fixed but needs validation)
- **Where:** Project → Run Audit
- **What happens:** Audit spins forever on Vercel Hobby (10s default timeout). Fixed with `maxDuration=60` but untested with a real API key.
- **Impact:** Core feature doesn't work if timeout isn't sufficient.

## Major Issues

### 🟠 M1: "Check your email" page shown even with email confirmation disabled
- **Where:** Signup flow
- **What happens:** After signup, shows "Check your email" confirmation page. User navigating to /login does log them in (they ARE authenticated), but the "check email" page is misleading.
- **Fix:** If email confirmation is disabled in Supabase, redirect to dashboard immediately after signup.

### 🟠 M2: Password field appears as plaintext
- **Where:** Login and Signup pages
- **What happens:** Password input renders as `type="text"` (visible). The show/hide toggle button [ref=e5] exists but has no icon or label — it's an invisible button.
- **Impact:** Password visible on screen by default. Security concern.

### 🟠 M3: "No valid LLM API key" error is unstyled plain text
- **Where:** Project overview → Generate Summary / Generate Journeys
- **What happens:** Error message appears as plain text, no red styling, no link to settings
- **Fix:** Red banner with a link: "No API key configured. [Add one in Settings →](/dashboard/settings)"

### 🟠 M4: AI buttons still clickable when no API key exists
- **Where:** Project overview
- **What happens:** Generate Summary, Generate Journeys, Run Audit buttons are enabled even when there's no API key. User clicks, waits, then gets an error.
- **Fix:** Disable buttons + show tooltip "Add an API key in Settings first"

### 🟠 M5: Auth config page references Playwright
- **Where:** Project Settings → Auth Configuration
- **What happens:** "Record Login" option references Playwright browser recording, which was removed
- **Fix:** Remove Playwright option, update copy

### 🟠 M6: Features not auto-extracted after crawl
- **Where:** Project overview
- **What happens:** After crawl completes, "Features Extracted: 0". User has to manually click somewhere (unclear where) to extract features.
- **Fix:** Auto-extract features after crawl, or make it a clear next step

## Minor Issues

### 🟡 m1: Login error not visually styled
- **Where:** Login page
- **What happens:** "Invalid login credentials" appears as unstyled text mixed with form labels. No red border, no icon.
- **Fix:** Red error banner below the form or red border on inputs

### 🟡 m2: Unlabeled buttons on login/signup
- **Where:** Both pages
- **What happens:** Show/hide password toggle has no icon or accessible label — appears as empty clickable area
- **Fix:** Add eye/eye-off icon, add aria-label

### 🟡 m3: User avatar shows "U" instead of initials
- **Where:** Top-right header, all authenticated pages
- **What happens:** Shows "U" instead of user's initials (should be "WU" for Wolfgang UX Test)
- **Fix:** Extract initials from user's full name

### 🟡 m4: Sidebar doesn't show user name or email
- **Where:** Left sidebar
- **What happens:** No indication of who's logged in
- **Fix:** Show name or email at bottom of sidebar near sign out

### 🟡 m5: Empty dashboard is bleak for new users
- **Where:** Dashboard after first login
- **What happens:** All zeros, empty charts, no onboarding guidance
- **Fix:** Show a welcome banner: "Welcome! Let's set up your first project." with a guided flow

### 🟡 m6: Unlabeled icon buttons on project page
- **Where:** Project detail page (settings gear, another mystery button)
- **What happens:** Two icon buttons next to project title have no labels or tooltips
- **Fix:** Add tooltips: "Project Settings", "Delete Project" (or whatever they do)

### 🟡 m7: Journeys not expandable
- **Where:** Project → Journeys tab
- **What happens:** Journey cards show step count but can't be expanded to see individual steps
- **Fix:** Add click-to-expand with step details (in progress, agent spawned earlier)

### 🟡 m8: GitHub/Google OAuth buttons shown but not configured
- **Where:** Login and Signup pages
- **What happens:** GitHub and Google buttons appear but those providers are disabled in Supabase
- **Fix:** Only show OAuth buttons for enabled providers, or hide them entirely

### 🟡 m9: FAQ answers visible by default
- **Where:** Landing page FAQ section
- **What happens:** All FAQ accordion items appear open/expanded by default
- **Fix:** Collapse by default, expand on click

### 🟡 m10: Landing page "Trusted by" section has fake logos
- **Where:** Landing page
- **What happens:** Shows "Vercel, Supabase, Linear, Raycast, Resend, Cal.com" — these aren't real customers
- **Impact:** Could cause legal issues. Remove or replace with "Trusted by X product teams" without naming companies

### 🟡 m11: Fake testimonials on landing page
- **Where:** Landing page testimonials section
- **What happens:** Fake people (Sarah Chen, Marcus Rivera, Aisha Patel) with fake companies and fake quotes
- **Impact:** Ethical/legal concern. Remove testimonials section or replace with "Be the first to try Scrutiny"

## Summary

**Showstoppers (must fix before launch):**
1. C1 — API key adding is completely broken (kicks to landing page)
2. M1 — Signup flow shows misleading "check email" page
3. M2 — Password visible by default

**Should fix:**
4. C2 — Crawl status never updates
5. M3/M4 — Better API key error messaging
6. m10/m11 — Remove fake logos and testimonials (legal risk)
7. m8 — Hide non-functional OAuth buttons

**Nice to have:**
8. Everything else
