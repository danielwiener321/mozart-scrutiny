export const DEMO_PROJECT = {
  id: "demo-project-001",
  name: "Acme SaaS Platform",
  url: "https://app.acme.io",
  description:
    "A B2B SaaS platform for project management with team collaboration, task tracking, and analytics dashboards.",
  product_summary:
    "Acme SaaS Platform is a comprehensive project management solution targeting B2B teams. The application features a dashboard with analytics, project and task management, team collaboration tools, and settings management. Key user flows include onboarding, project creation, task assignment, and report generation. The platform uses a left-sidebar navigation pattern with a topbar for user actions.",
  created_at: "2025-11-15T10:30:00Z",
};

export const DEMO_AUDIT = {
  id: "demo-audit-001",
  project_id: "demo-project-001",
  status: "completed",
  score: 68,
  summary:
    "The audit identified 23 UX issues across 42 pages. Critical issues include missing form labels on the checkout flow, insufficient color contrast in the sidebar navigation, and a broken back-navigation pattern on the settings page. The overall UX health score is 68/100, indicating significant room for improvement in accessibility and form usability.",
  created_at: "2025-12-01T14:00:00Z",
  completed_at: "2025-12-01T14:12:00Z",
};

export interface DemoJourney {
  id: string;
  name: string;
  persona: string | null;
  priority: string;
}

export interface DemoStep {
  id: string;
  journey_id: string;
  step_order: number;
  action: string;
  expected_outcome: string | null;
}

export const DEMO_JOURNEYS: DemoJourney[] = [
  {
    id: "demo-journey-onboarding",
    name: "Onboarding",
    persona: "New User",
    priority: "high",
  },
  {
    id: "demo-journey-core",
    name: "Core Workflow",
    persona: "Project Manager",
    priority: "high",
  },
  {
    id: "demo-journey-settings",
    name: "Settings & Account",
    persona: "Any User",
    priority: "medium",
  },
];

export const DEMO_STEPS: DemoStep[] = [
  // Onboarding (5 steps)
  {
    id: "ds-onb-1",
    journey_id: "demo-journey-onboarding",
    step_order: 1,
    action: "Visit landing page and click Sign Up",
    expected_outcome: "Registration form is displayed with clear fields",
  },
  {
    id: "ds-onb-2",
    journey_id: "demo-journey-onboarding",
    step_order: 2,
    action: "Complete the registration form",
    expected_outcome: "Account is created and confirmation email is sent",
  },
  {
    id: "ds-onb-3",
    journey_id: "demo-journey-onboarding",
    step_order: 3,
    action: "Verify email and log in",
    expected_outcome: "User is authenticated and redirected to dashboard",
  },
  {
    id: "ds-onb-4",
    journey_id: "demo-journey-onboarding",
    step_order: 4,
    action: "Complete the onboarding wizard",
    expected_outcome: "User preferences are saved and first-run tips are shown",
  },
  {
    id: "ds-onb-5",
    journey_id: "demo-journey-onboarding",
    step_order: 5,
    action: "Create first project",
    expected_outcome: "New project appears in the dashboard project list",
  },
  // Core Workflow (5 steps)
  {
    id: "ds-core-1",
    journey_id: "demo-journey-core",
    step_order: 1,
    action: "Navigate to the dashboard",
    expected_outcome: "Dashboard loads with charts, stats, and recent activity",
  },
  {
    id: "ds-core-2",
    journey_id: "demo-journey-core",
    step_order: 2,
    action: "Open the project list and browse projects",
    expected_outcome: "All projects display with status, scores, and actions",
  },
  {
    id: "ds-core-3",
    journey_id: "demo-journey-core",
    step_order: 3,
    action: "Create a new project with details",
    expected_outcome:
      "Project is created and user is redirected to project page",
  },
  {
    id: "ds-core-4",
    journey_id: "demo-journey-core",
    step_order: 4,
    action: "View project analytics and audit results",
    expected_outcome: "Charts and findings are displayed with filter options",
  },
  {
    id: "ds-core-5",
    journey_id: "demo-journey-core",
    step_order: 5,
    action: "Manage tasks and team assignments",
    expected_outcome:
      "Tasks can be created, assigned, and tracked with status updates",
  },
  // Settings (3 steps)
  {
    id: "ds-set-1",
    journey_id: "demo-journey-settings",
    step_order: 1,
    action: "Navigate to the settings page",
    expected_outcome: "Settings page loads with all configuration sections",
  },
  {
    id: "ds-set-2",
    journey_id: "demo-journey-settings",
    step_order: 2,
    action: "Update profile information and preferences",
    expected_outcome:
      "Changes are saved with confirmation and fields retain values",
  },
  {
    id: "ds-set-3",
    journey_id: "demo-journey-settings",
    step_order: 3,
    action: "Manage notification preferences and integrations",
    expected_outcome:
      "Notifications can be toggled per-channel with immediate effect",
  },
];

export const DEMO_FINDINGS = [
  {
    id: "demo-finding-001",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-onboarding",
    step_index: 2,
    title: "Missing form labels on checkout page",
    description:
      "The checkout page has 4 input fields (card number, expiry, CVV, billing address) that use placeholder text instead of visible labels. When the field is focused and placeholder disappears, users lose context of what information is expected. This violates WCAG 2.1 SC 1.3.1 (Info and Relationships) and creates accessibility barriers for screen reader users.",
    severity: "critical",
    category: "accessibility",
    page_url: "https://app.acme.io/checkout",
    recommendation:
      "Add visible <label> elements associated with each input using the for/id attribute pair. Keep placeholder text as supplementary hints but ensure labels are always visible.",
    created_at: "2025-12-01T14:05:00Z",
  },
  {
    id: "demo-finding-002",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 1,
    title: "Insufficient color contrast in sidebar navigation",
    description:
      "The sidebar navigation text uses #9ca3af on a #111827 background, resulting in a contrast ratio of 3.8:1. This fails WCAG AA requirements for normal text (minimum 4.5:1). Inactive nav items are particularly hard to read in bright ambient lighting conditions.",
    severity: "critical",
    category: "accessibility",
    page_url: "https://app.acme.io/dashboard",
    recommendation:
      "Increase the text color brightness to at least #d1d5db (#D1D5DB) which provides a 7.2:1 contrast ratio, meeting both AA and AAA standards.",
    created_at: "2025-12-01T14:05:30Z",
  },
  {
    id: "demo-finding-003",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-settings",
    step_index: 1,
    title: "Broken back-navigation on settings page",
    description:
      "After saving settings and clicking the browser back button, users are taken to the login page instead of the previous dashboard view. This appears to be caused by a full page reload after form submission that replaces the history entry.",
    severity: "critical",
    category: "functional",
    page_url: "https://app.acme.io/settings",
    recommendation:
      "Use client-side form submission (fetch/XHR) instead of traditional form POST. Ensure the save action does not replace the browser history entry. Consider using router.push() or similar client-side navigation.",
    created_at: "2025-12-01T14:06:00Z",
  },
  {
    id: "demo-finding-004",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-onboarding",
    step_index: 1,
    title: "Inconsistent button styles across navigation flows",
    description:
      "Primary action buttons use three different visual styles across the application: rounded with shadow on dashboard, flat with border on project pages, and pill-shaped on settings. This creates cognitive load and makes it harder for users to identify the primary action on each page.",
    severity: "major",
    category: "ux",
    page_url: "https://app.acme.io",
    recommendation:
      "Standardize the primary button component across all pages. Use a single design token for primary buttons (e.g., rounded-lg, bg-primary, consistent padding) and ensure it's used everywhere through a shared Button component.",
    created_at: "2025-12-01T14:06:30Z",
  },
  {
    id: "demo-finding-005",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 1,
    title: "No loading state for data-heavy dashboard widgets",
    description:
      "The analytics dashboard renders empty chart containers for 2-3 seconds while data loads, with no visual feedback. Users may perceive this as a broken page or empty state rather than content that is loading.",
    severity: "major",
    category: "ux",
    page_url: "https://app.acme.io/dashboard",
    recommendation:
      "Add skeleton loading states (animated placeholder shapes) for each dashboard widget. Show a subtle shimmer effect that matches the final layout dimensions to prevent layout shift.",
    created_at: "2025-12-01T14:07:00Z",
  },
  {
    id: "demo-finding-006",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 3,
    title: "Form does not preserve data on validation error",
    description:
      "When the project creation form fails validation (e.g., duplicate project name), the page reloads and all form fields are cleared. Users must re-enter all information from scratch, which is frustrating especially for the description textarea.",
    severity: "major",
    category: "ux",
    page_url: "https://app.acme.io/projects/new",
    recommendation:
      "Handle form validation client-side before submission. If server-side validation fails, preserve all form field values and display the error message inline next to the relevant field.",
    created_at: "2025-12-01T14:07:30Z",
  },
  {
    id: "demo-finding-007",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 2,
    title: "Missing keyboard navigation for dropdown menus",
    description:
      "Custom dropdown menus in the toolbar and filter bar cannot be navigated using keyboard arrow keys. Users can Tab to the dropdown trigger but cannot open or navigate options without a mouse.",
    severity: "major",
    category: "accessibility",
    page_url: "https://app.acme.io/projects",
    recommendation:
      "Implement WAI-ARIA combobox or listbox pattern. Ensure dropdown can be opened with Enter/Space, navigated with Arrow keys, and selected with Enter. Use Radix UI or similar accessible component library.",
    created_at: "2025-12-01T14:08:00Z",
  },
  {
    id: "demo-finding-008",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 5,
    title: "Images missing alt text on team member avatars",
    description:
      "Team member avatar images across the collaboration panel use empty alt attributes. Screen reader users cannot identify which team member is being displayed.",
    severity: "major",
    category: "accessibility",
    page_url: "https://app.acme.io/team",
    recommendation:
      'Set meaningful alt text on avatar images, e.g., alt="Profile photo of Jane Smith". For decorative avatars next to visible names, use alt="" (empty but present) intentionally.',
    created_at: "2025-12-01T14:08:30Z",
  },
  {
    id: "demo-finding-009",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-settings",
    step_index: 1,
    title: "Low contrast text in footer links",
    description:
      "Footer links use a very light gray (#6b7280) on white (#ffffff) background, resulting in a 4.2:1 contrast ratio. While close to the AA threshold, this fails for users with mild visual impairments.",
    severity: "minor",
    category: "accessibility",
    page_url: "https://app.acme.io",
    recommendation:
      "Darken footer link text to #4b5563 or darker to achieve at least 4.5:1 contrast ratio for AA compliance.",
    created_at: "2025-12-01T14:09:00Z",
  },
  {
    id: "demo-finding-010",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 4,
    title: "Tooltip truncation on small screens",
    description:
      "Info tooltips on the analytics dashboard overflow the viewport on screens narrower than 375px. The tooltip content is cut off and unreadable on mobile devices.",
    severity: "minor",
    category: "visual",
    page_url: "https://app.acme.io/dashboard",
    recommendation:
      "Implement responsive tooltip positioning that detects viewport boundaries and flips/repositions accordingly. Consider using a tooltip library with built-in boundary detection.",
    created_at: "2025-12-01T14:09:30Z",
  },
  {
    id: "demo-finding-011",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 5,
    title: "Task creation modal lacks focus trap",
    description:
      "When the 'Create Task' modal is open, Tab key navigation moves focus to elements behind the modal overlay. This makes the modal difficult to use with keyboard only and violates modal dialog accessibility expectations.",
    severity: "major",
    category: "accessibility",
    page_url: "https://app.acme.io/tasks",
    recommendation:
      "Implement a focus trap within the modal. Focus should cycle between the first and last focusable elements inside the modal. Use Radix Dialog or a focus-trap library.",
    created_at: "2025-12-01T14:10:00Z",
  },
  {
    id: "demo-finding-012",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 2,
    title: "No confirmation before destructive actions",
    description:
      "The 'Delete Project' and 'Remove Team Member' actions execute immediately without confirmation. A single accidental click can cause permanent data loss.",
    severity: "major",
    category: "ux",
    page_url: "https://app.acme.io/projects",
    recommendation:
      "Add a confirmation dialog for all destructive actions. For high-impact actions like project deletion, require the user to type the project name to confirm.",
    created_at: "2025-12-01T14:10:30Z",
  },
  {
    id: "demo-finding-013",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 1,
    title: "Notification bell has no unread count indicator",
    description:
      "The notification bell icon in the top bar does not show a badge or count of unread notifications. Users have no visual cue that new notifications are available without clicking the icon.",
    severity: "minor",
    category: "ux",
    page_url: "https://app.acme.io/dashboard",
    recommendation:
      "Add a red dot or numeric badge to the notification bell icon when there are unread notifications. Clear the badge when the user opens the notifications panel.",
    created_at: "2025-12-01T14:11:00Z",
  },
  {
    id: "demo-finding-014",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-settings",
    step_index: 1,
    title: "Table not responsive on mobile viewport",
    description:
      "The project list table renders with horizontal scrolling on mobile screens, but the scroll indicator is not visible. Users don't realize they can scroll right to see additional columns (status, last updated, actions).",
    severity: "minor",
    category: "visual",
    page_url: "https://app.acme.io/projects",
    recommendation:
      "Either convert the table to a card-based layout on mobile, or add a visible horizontal scroll indicator. Consider prioritizing columns and hiding less important ones on small screens.",
    created_at: "2025-12-01T14:11:30Z",
  },
  {
    id: "demo-finding-015",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-core",
    step_index: 1,
    title: "Slow page transition between dashboard and projects",
    description:
      "Navigating from the dashboard to the projects page takes 1.8 seconds with no loading indicator. The page appears frozen during this time, leading to double-clicks and confused users.",
    severity: "minor",
    category: "performance",
    page_url: "https://app.acme.io/dashboard",
    recommendation:
      "Add a top-of-page progress bar or page transition animation. Consider implementing optimistic navigation with Next.js loading.tsx conventions or prefetching project data.",
    created_at: "2025-12-01T14:12:00Z",
  },
  {
    id: "demo-finding-016",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-onboarding",
    step_index: 4,
    title: "Search input lacks clear button",
    description:
      "The global search input in the top bar has no 'X' button to clear the current search term. Users must manually select all text and delete it, which adds friction to the search workflow.",
    severity: "cosmetic",
    category: "ux",
    page_url: "https://app.acme.io",
    recommendation:
      "Add a clear button (X icon) inside the search input that appears when text is present. Clicking it should clear the input and reset search results.",
    created_at: "2025-12-01T14:12:30Z",
  },
  {
    id: "demo-finding-017",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-settings",
    step_index: 1,
    title: "Favicon missing for bookmarked tabs",
    description:
      "The application does not have a custom favicon. Browser tabs show the default document icon, making it hard to identify the Acme tab among multiple open tabs.",
    severity: "cosmetic",
    category: "visual",
    page_url: "https://app.acme.io",
    recommendation:
      "Add a favicon.ico and multiple resolution PNG icons. Include apple-touch-icon for iOS home screen bookmarks. Use your brand logo/mark as the favicon.",
    created_at: "2025-12-01T14:13:00Z",
  },
  {
    id: "demo-finding-018",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-settings",
    step_index: 2,
    title: "Error messages use technical jargon",
    description:
      'API error messages are displayed directly to users (e.g., "422 Unprocessable Entity: unique constraint violation on projects.name"). Users cannot understand or act on these messages.',
    severity: "minor",
    category: "ux",
    page_url: "https://app.acme.io/projects/new",
    recommendation:
      'Map API error codes to user-friendly messages. For example, display "A project with this name already exists. Please choose a different name." instead of raw error details.',
    created_at: "2025-12-01T14:13:30Z",
  },
  {
    id: "demo-finding-019",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-settings",
    step_index: 2,
    title: "Auto-save not indicated in settings",
    description:
      "The user profile settings page auto-saves changes but provides no visual confirmation. Users are unsure whether their changes were saved and may repeatedly click the save button.",
    severity: "minor",
    category: "ux",
    page_url: "https://app.acme.io/settings/profile",
    recommendation:
      "Show a brief 'Saved' confirmation near the field that was changed, or display a toast notification confirming the save. Add a subtle animation to reinforce the feedback.",
    created_at: "2025-12-01T14:14:00Z",
  },
  {
    id: "demo-finding-020",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-settings",
    step_index: 3,
    title: "Date picker not localized",
    description:
      "The task due date picker always shows dates in MM/DD/YYYY format regardless of user locale. European users expect DD/MM/YYYY format, leading to date entry errors.",
    severity: "minor",
    category: "ux",
    page_url: "https://app.acme.io/tasks/new",
    recommendation:
      "Use the browser's Intl.DateTimeFormat API to detect and respect the user's locale for date formatting. Alternatively, allow users to set their preferred date format in settings.",
    created_at: "2025-12-01T14:14:30Z",
  },
  {
    id: "demo-finding-021",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-onboarding",
    step_index: 5,
    title: "Empty state lacks guidance on analytics page",
    description:
      "When no data is available on the analytics page, it shows a blank white area with no explanation. New users don't understand why charts are empty or what they need to do to generate data.",
    severity: "minor",
    category: "ux",
    page_url: "https://app.acme.io/analytics",
    recommendation:
      "Add an illustrated empty state with a brief explanation (e.g., 'No analytics data yet') and a call-to-action button (e.g., 'Create your first project' or 'Import data').",
    created_at: "2025-12-01T14:15:00Z",
  },
  {
    id: "demo-finding-022",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-onboarding",
    step_index: 3,
    title: "Password field allows paste but shows warning",
    description:
      "The login password field shows a yellow warning banner saying 'Pasting passwords is not recommended' when users paste from a password manager. This is misleading \u2014 pasting from password managers is actually the most secure practice.",
    severity: "cosmetic",
    category: "ux",
    page_url: "https://app.acme.io/login",
    recommendation:
      "Remove the paste warning entirely. Password managers are a security best practice and should be encouraged, not discouraged.",
    created_at: "2025-12-01T14:15:30Z",
  },
  {
    id: "demo-finding-023",
    audit_id: "demo-audit-001",
    journey_id: "demo-journey-settings",
    step_index: 1,
    title: "Scrollbar styling inconsistent across browsers",
    description:
      "Custom scrollbar styles only apply in WebKit browsers (Chrome, Safari, Edge). Firefox shows the default system scrollbar, creating visual inconsistency for the ~8% of users on Firefox.",
    severity: "cosmetic",
    category: "visual",
    page_url: "https://app.acme.io",
    recommendation:
      "Add Firefox scrollbar styling using scrollbar-width and scrollbar-color CSS properties alongside existing WebKit pseudo-elements. Alternatively, use a scrollbar library for cross-browser consistency.",
    created_at: "2025-12-01T14:16:00Z",
  },
];

export function getDemoStats() {
  const severityCounts: Record<string, number> = {
    critical: 0,
    major: 0,
    minor: 0,
    cosmetic: 0,
  };
  const categoryCounts: Record<string, number> = {};

  for (const f of DEMO_FINDINGS) {
    severityCounts[f.severity] = (severityCounts[f.severity] || 0) + 1;
    categoryCounts[f.category] = (categoryCounts[f.category] || 0) + 1;
  }

  return {
    project: DEMO_PROJECT,
    audit: DEMO_AUDIT,
    findings: DEMO_FINDINGS,
    journeys: DEMO_JOURNEYS,
    steps: DEMO_STEPS,
    stats: {
      projects: 1,
      audits: 1,
      findings: DEMO_FINDINGS.length,
      avgScore: DEMO_AUDIT.score,
    },
    severityCounts,
    categoryCounts,
  };
}
