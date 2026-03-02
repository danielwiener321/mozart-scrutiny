import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchFindings, exportFindings } from "@/lib/services/findings-service";
import { createMockSupabase } from "../setup";

// ── Fixtures ───────────────────────────────────────────────────────────
const SAMPLE_FINDINGS = [
  {
    id: "f-1",
    audit_id: "audit-1",
    severity: "critical",
    category: "accessibility",
    title: "Missing alt text on hero image",
    description: "The hero image at /hero.png has no alt text",
    page_url: "https://example.com",
    suggested_fix: "Add descriptive alt text to the hero image",
    heuristic: "WCAG 2.2 AA - Non-text Content",
    step_index: 1,
    created_at: "2024-01-01T00:00:00Z",
    journey_id: "j-1",
    exported_to: [],
  },
  {
    id: "f-2",
    audit_id: "audit-1",
    severity: "minor",
    category: "ux",
    title: "No loading indicator",
    description: "Form submission has no visual feedback",
    page_url: "https://example.com/login",
    suggested_fix: "Add a spinner or progress bar during submission",
    heuristic: "Visibility of System Status",
    step_index: 2,
    created_at: "2024-01-01T00:01:00Z",
    journey_id: "j-1",
    exported_to: [],
  },
];

describe("findings-service", () => {
  describe("fetchFindings", () => {
    it("fetches findings by auditId", async () => {
      const supabase = createMockSupabase({
        audits: [{ id: "audit-1", project_id: "proj-1" }],
        projects: [{ id: "proj-1", user_id: "user-1" }],
        findings: SAMPLE_FINDINGS,
      });

      const result = await fetchFindings({
        supabase,
        userId: "user-1",
        auditId: "audit-1",
      });

      expect(result).toHaveLength(2);
      expect(result[0].title).toBe("Missing alt text on hero image");
    });

    it("fetches findings by projectId", async () => {
      const supabase = createMockSupabase({
        projects: [{ id: "proj-1", user_id: "user-1" }],
        audits: [{ id: "audit-1", project_id: "proj-1" }],
        findings: SAMPLE_FINDINGS,
      });

      const result = await fetchFindings({
        supabase,
        userId: "user-1",
        projectId: "proj-1",
      });

      expect(result).toHaveLength(2);
    });

    it("throws when neither auditId nor projectId given", async () => {
      const supabase = createMockSupabase({});

      await expect(
        fetchFindings({ supabase, userId: "user-1" })
      ).rejects.toThrow("auditId or projectId is required");
    });

    it("throws when audit not found", async () => {
      const supabase = createMockSupabase({
        audits: [],
      });

      await expect(
        fetchFindings({ supabase, userId: "user-1", auditId: "nonexistent" })
      ).rejects.toThrow("Audit not found");
    });

    it("returns empty for project with no audits", async () => {
      const supabase = createMockSupabase({
        projects: [{ id: "proj-1", user_id: "user-1" }],
        audits: [],
      });

      const result = await fetchFindings({
        supabase,
        userId: "user-1",
        projectId: "proj-1",
      });

      expect(result).toHaveLength(0);
    });
  });

  describe("exportFindings", () => {
    it("exports to JSON format correctly", () => {
      const result = exportFindings({
        findings: SAMPLE_FINDINGS,
        format: "json",
        auditId: "audit-1",
      });

      expect(result.contentType).toBe("application/json");
      expect(result.filename).toContain("findings-audit-1");
      expect(result.filename).toMatch(/\.json$/);

      const parsed = JSON.parse(result.content);
      expect(parsed.findings).toHaveLength(2);
      expect(parsed.count).toBe(2);
      expect(parsed.exported_at).toBeDefined();
      expect(parsed.findings[0].severity).toBe("critical");
    });

    it("exports to CSV format correctly", () => {
      const result = exportFindings({
        findings: SAMPLE_FINDINGS,
        format: "csv",
        projectId: "proj-1",
      });

      expect(result.contentType).toBe("text/csv; charset=utf-8");
      expect(result.filename).toContain("findings-proj-1");
      expect(result.filename).toMatch(/\.csv$/);

      const lines = result.content.split("\n");
      // Header + 2 data rows
      expect(lines).toHaveLength(3);
      expect(lines[0]).toContain("ID,Severity,Category,Title");
    });

    it("handles empty findings array", () => {
      const jsonResult = exportFindings({
        findings: [],
        format: "json",
        auditId: "audit-1",
      });

      const parsed = JSON.parse(jsonResult.content);
      expect(parsed.findings).toHaveLength(0);
      expect(parsed.count).toBe(0);

      const csvResult = exportFindings({
        findings: [],
        format: "csv",
        auditId: "audit-1",
      });

      const lines = csvResult.content.split("\n");
      expect(lines).toHaveLength(1); // Just the header row
    });

    it("escapes CSV special characters", () => {
      const findingsWithCommas = [
        {
          ...SAMPLE_FINDINGS[0],
          title: 'Issue with "quotes" and, commas',
          description: "Line 1\nLine 2",
        },
      ];

      const result = exportFindings({
        findings: findingsWithCommas,
        format: "csv",
        auditId: "audit-1",
      });

      // The title should be properly escaped with double quotes
      expect(result.content).toContain('"Issue with ""quotes"" and, commas"');
    });
  });
});
