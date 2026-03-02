import { vi } from "vitest";

// ── Mock global fetch ──────────────────────────────────────────────────
// Each test file should call vi.mocked(fetch).mockImplementation(...)
// or vi.mocked(fetch).mockResolvedValue(...) as needed.
vi.stubGlobal(
  "fetch",
  vi.fn(() =>
    Promise.resolve(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    )
  )
);

// ── Mock environment variables ─────────────────────────────────────────
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

// ── Suppress noisy console.log from services during tests ──────────────
vi.spyOn(console, "log").mockImplementation(() => {});

// ── In-memory Supabase mock factory ────────────────────────────────────
// Usage: const supabase = createMockSupabase(tables)
// tables is Record<string, any[]> where keys are table names.

interface MockQueryBuilder {
  select: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
  or: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
  [key: string]: any;
}

export function createMockSupabase(
  tables: Record<string, any[]> = {}
): { from: ReturnType<typeof vi.fn> } {
  // Deep clone initial data so mutations don't bleed between tests
  const store: Record<string, any[]> = {};
  for (const [k, v] of Object.entries(tables)) {
    store[k] = JSON.parse(JSON.stringify(v));
  }

  function makeBuilder(tableName: string): MockQueryBuilder {
    let rows = store[tableName] || [];
    let pendingInsert: any = null;
    let pendingUpdate: any = null;
    let isDelete = false;
    let filters: Array<{ type: string; args: any[] }> = [];
    let selectFields: string | null = null;
    let selectOptions: any = null;

    const builder: MockQueryBuilder = {} as any;

    const resolveRows = () => {
      let result = [...rows];
      for (const f of filters) {
        if (f.type === "eq") {
          result = result.filter((r) => r[f.args[0]] === f.args[1]);
        } else if (f.type === "in") {
          result = result.filter((r) => f.args[1].includes(r[f.args[0]]));
        }
      }
      return result;
    };

    const wrap = (fn: () => any) => {
      const result = fn();
      return { ...builder, ...result };
    };

    builder.select = vi.fn((fields?: string, opts?: any) => {
      selectFields = fields || "*";
      selectOptions = opts || null;
      return builder;
    });

    builder.insert = vi.fn((data: any) => {
      pendingInsert = data;
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        const withId = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...item };
        if (!store[tableName]) store[tableName] = [];
        store[tableName].push(withId);
      }
      rows = store[tableName];
      return builder;
    });

    builder.update = vi.fn((data: any) => {
      pendingUpdate = data;
      return builder;
    });

    builder.delete = vi.fn(() => {
      isDelete = true;
      return builder;
    });

    builder.eq = vi.fn((col: string, val: any) => {
      filters.push({ type: "eq", args: [col, val] });
      // Apply update/delete immediately when chaining
      if (pendingUpdate) {
        const matching = resolveRows();
        for (const row of matching) {
          Object.assign(row, pendingUpdate);
        }
      }
      if (isDelete) {
        const matching = resolveRows();
        const ids = new Set(matching.map((r) => JSON.stringify(r)));
        store[tableName] = (store[tableName] || []).filter(
          (r) => !ids.has(JSON.stringify(r))
        );
        rows = store[tableName];
      }
      return builder;
    });

    builder.in = vi.fn((col: string, vals: any[]) => {
      filters.push({ type: "in", args: [col, vals] });
      if (isDelete) {
        store[tableName] = (store[tableName] || []).filter(
          (r) => !vals.includes(r[col])
        );
        rows = store[tableName];
      }
      return builder;
    });

    builder.or = vi.fn(() => builder);

    builder.order = vi.fn(() => builder);

    builder.limit = vi.fn(() => builder);

    builder.single = vi.fn(() => {
      const resolved = resolveRows();
      if (selectOptions?.count === "exact" && selectOptions?.head) {
        return { count: resolved.length, data: null, error: null };
      }
      const item = resolved[0] || null;
      return {
        data: item,
        error: item ? null : { message: "Not found" },
      };
    });

    // Terminal — returns { data, error, count }
    // When select() was called without single(), calling .then() or awaiting returns all rows
    // We hack this by making the builder thenable
    const originalThen = (builder as any).then;
    Object.defineProperty(builder, "then", {
      get() {
        return (resolve: any) => {
          const resolved = resolveRows();
          if (selectOptions?.count === "exact" && selectOptions?.head) {
            resolve({ count: resolved.length, data: null, error: null });
          } else {
            resolve({ data: resolved, error: null });
          }
        };
      },
    });

    return builder;
  }

  return {
    from: vi.fn((tableName: string) => makeBuilder(tableName)),
  };
}
