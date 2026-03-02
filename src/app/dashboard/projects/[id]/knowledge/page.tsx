"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft,
  Search,
  Loader2,
  Brain,
  FileText,
  Globe,
  FormInput,
  MousePointerClick,
  Navigation,
  GitBranch,
  X,
  Sparkles,
  Zap,
  Info,
  ArrowRight,
  Route,
  Trash2,
  Pencil,
  Check,
  Calendar,
} from "lucide-react";

interface KnowledgeItem {
  id: string;
  title: string | null;
  content: string | null;
  type: string;
  source: string;
  url: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

interface GraphNode {
  id: string;
  label: string;
  type: string;
  source: string;
  url: string | null;
  x: number;
  y: number;
  radius: number;
}

interface GraphEdge {
  from: string;
  to: string;
  label: string;
}

const TYPE_COLORS: Record<string, string> = {
  page: "#3b82f6",
  feature: "#8b5cf6",
  navigation: "#06b6d4",
  form: "#f59e0b",
  cta: "#ef4444",
  documentation: "#10b981",
  issue: "#f97316",
  pr: "#6366f1",
  persona: "#ec4899",
  other: "#6b7280",
};

const TYPE_ICONS: Record<string, typeof FileText> = {
  page: Globe,
  feature: Sparkles,
  navigation: Navigation,
  form: FormInput,
  cta: MousePointerClick,
  documentation: FileText,
  issue: GitBranch,
  pr: GitBranch,
  other: FileText,
};

const SOURCE_COLORS: Record<string, string> = {
  crawl: "#3b82f6",
  github: "#6366f1",
  linear: "#8b5cf6",
  jira: "#f59e0b",
  manual: "#10b981",
  api_docs: "#06b6d4",
};

export default function KnowledgeGraphPage() {
  const params = useParams();
  const projectId = params.id as string;
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [selectedNode, setSelectedNode] = useState<KnowledgeItem | null>(null);
  const [viewMode, setViewMode] = useState<"graph" | "list">("graph");
  const [extracting, setExtracting] = useState(false);
  const [extractResult, setExtractResult] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    loadData();
  }, [projectId]);

  async function loadData() {
    const { data: project } = await supabase
      .from("projects")
      .select("name")
      .eq("id", projectId)
      .single();
    setProjectName(project?.name || "");

    const { data } = await supabase
      .from("knowledge_items")
      .select("id, title, content, type, source, url, metadata, created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(200);
    setItems(data || []);
    setLoading(false);
  }

  async function handleSearch() {
    setSearching(true);
    const params = new URLSearchParams();
    if (searchQuery) params.set("q", searchQuery);
    if (typeFilter) params.set("type", typeFilter);
    if (sourceFilter) params.set("source", sourceFilter);

    try {
      const res = await fetch(
        `/api/projects/${projectId}/knowledge/search?${params.toString()}`
      );
      const data = await res.json();
      if (res.ok) {
        setItems(data.results);
      }
    } catch {
      // Fallback to full list
    }
    setSearching(false);
  }

  async function handleExtractFeatures() {
    setExtracting(true);
    setExtractResult(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/extract-features`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        setExtractResult(`Extracted ${data.featuresExtracted} features from crawled pages.`);
        loadData();
      } else {
        setExtractResult(`Error: ${data.error}`);
      }
    } catch {
      setExtractResult("Feature extraction failed. Check your API key in Settings.");
    }
    setExtracting(false);
  }

  async function handleDeleteItem(id: string) {
    if (!confirm("Delete this knowledge item?")) return;
    const { error } = await supabase.from("knowledge_items").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete item");
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
    if (selectedNode?.id === id) setSelectedNode(null);
    toast.success("Knowledge item deleted");
  }

  async function handleUpdateItem(id: string, updates: { title?: string; content?: string }) {
    const { error } = await supabase
      .from("knowledge_items")
      .update(updates)
      .eq("id", id);
    if (error) {
      toast.error("Failed to update item");
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...updates } : i))
    );
    if (selectedNode?.id === id) {
      setSelectedNode((prev) => (prev ? { ...prev, ...updates } : prev));
    }
    toast.success("Knowledge item updated");
  }

  function clearFilters() {
    setSearchQuery("");
    setTypeFilter(null);
    setSourceFilter(null);
    loadData();
  }

  // Get unique types and sources for filters
  const types = [...new Set(items.map((i) => i.type))];
  const sources = [...new Set(items.map((i) => i.source))];

  // Stats
  const pageCount = items.filter((i) => i.type === "page").length;
  const featureCount = items.filter((i) =>
    ["feature", "navigation", "form", "cta"].includes(i.type)
  ).length;
  const sourceCount = sources.length;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft size={14} />
          {projectName || "Back to project"}
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <Brain size={24} />
              Knowledge Graph
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Your product&apos;s structure — pages, features, and how they connect
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleExtractFeatures}
              disabled={extracting || items.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {extracting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Zap size={16} />
              )}
              {extracting ? "Extracting..." : "Extract Features"}
            </button>
          </div>
        </div>
        {extractResult && (
          <p className="mt-2 text-sm text-muted-foreground">{extractResult}</p>
        )}
      </div>

      {/* Info Banner — explains WHY this matters */}
      {showInfo && items.length > 0 && (
        <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
          <div className="flex items-start gap-3">
            <Info size={18} className="text-blue-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-blue-400">
                Why the Knowledge Graph matters
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                The knowledge graph maps your product&apos;s structure — every page, feature, form, and navigation flow
                discovered during crawling. This data powers AI-generated user journeys and enables smarter, more accurate
                UX audits. The more complete your knowledge graph, the better your audit results.
              </p>
              <div className="flex items-center gap-3 mt-3">
                {featureCount === 0 && pageCount > 0 && (
                  <button
                    onClick={handleExtractFeatures}
                    disabled={extracting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-600 disabled:opacity-50"
                  >
                    <Zap size={12} />
                    Extract features from pages
                  </button>
                )}
                <Link
                  href={`/dashboard/projects/${projectId}/journeys`}
                  className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:underline"
                >
                  <Route size={12} />
                  Generate journeys from this data
                  <ArrowRight size={10} />
                </Link>
              </div>
            </div>
            <button
              onClick={() => setShowInfo(false)}
              className="text-muted-foreground hover:text-foreground shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Globe size={14} />
            <span className="text-xs font-medium uppercase">Pages Crawled</span>
          </div>
          <p className="text-xl font-bold">{pageCount}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {pageCount === 0 ? "Crawl your website to populate" : "HTML pages discovered"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Sparkles size={14} />
            <span className="text-xs font-medium uppercase">Features Found</span>
          </div>
          <p className="text-xl font-bold">{featureCount}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {featureCount === 0 && pageCount > 0
              ? "Click \"Extract Features\" to find them"
              : featureCount === 0
                ? "Features, forms, CTAs, and navigation"
                : "Forms, CTAs, navigation, and features"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <GitBranch size={14} />
            <span className="text-xs font-medium uppercase">Data Sources</span>
          </div>
          <p className="text-xl font-bold">{sourceCount}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {sourceCount === 0 ? "Crawl, GitHub, Linear, Jira..." : sources.join(", ")}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="Search pages, features, forms..."
                className="w-full rounded-lg border border-border bg-input pl-9 pr-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <select
            value={typeFilter || ""}
            onChange={(e) => setTypeFilter(e.target.value || null)}
            className="rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none"
          >
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={sourceFilter || ""}
            onChange={(e) => setSourceFilter(e.target.value || null)}
            className="rounded-lg border border-border bg-input px-3 py-2 text-sm focus:border-primary focus:outline-none"
          >
            <option value="">All sources</option>
            {sources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            onClick={handleSearch}
            disabled={searching}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {searching ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              "Search"
            )}
          </button>
          {(searchQuery || typeFilter || sourceFilter) && (
            <button
              onClick={clearFilters}
              className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* View Toggle */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setViewMode("graph")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            viewMode === "graph"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Graph View
        </button>
        <button
          onClick={() => setViewMode("list")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            viewMode === "list"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          List View
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16 text-center">
          <Brain size={40} className="text-muted-foreground mb-4" />
          <h2 className="text-lg font-semibold">No knowledge items yet</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md">
            The knowledge graph is empty. Start by crawling your website — this will map every page,
            form, and navigation element. Then extract features for deeper analysis.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-3 mt-6">
            <Link
              href={`/dashboard/projects/${projectId}`}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Globe size={16} />
              Crawl Website
            </Link>
            <Link
              href={`/dashboard/projects/${projectId}/integrations`}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent"
            >
              <GitBranch size={16} />
              Connect Integrations
            </Link>
          </div>
        </div>
      ) : viewMode === "graph" ? (
        <KnowledgeGraph
          items={items}
          onSelectNode={setSelectedNode}
          selectedNode={selectedNode}
        />
      ) : (
        <KnowledgeList items={items} onDelete={handleDeleteItem} onUpdate={handleUpdateItem} />
      )}

      {/* Selected Node Detail */}
      {selectedNode && (
        <SelectedNodePanel
          node={selectedNode}
          onClose={() => setSelectedNode(null)}
          onDelete={handleDeleteItem}
          onUpdate={handleUpdateItem}
        />
      )}
    </div>
  );
}

function ContentPreview({ content }: { content: string }) {
  try {
    const parsed = JSON.parse(content);
    return (
      <div className="space-y-2 text-sm">
        {parsed.headings && parsed.headings.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground">Headings:</p>
            <ul className="list-disc list-inside text-xs space-y-0.5">
              {parsed.headings.slice(0, 8).map((h: string, i: number) => (
                <li key={i} className="truncate">
                  {h}
                </li>
              ))}
              {parsed.headings.length > 8 && (
                <li className="text-muted-foreground">
                  +{parsed.headings.length - 8} more
                </li>
              )}
            </ul>
          </div>
        )}
        {parsed.forms && parsed.forms.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground">Forms:</p>
            <ul className="list-disc list-inside text-xs space-y-0.5">
              {parsed.forms.map(
                (
                  f: { action: string; fields: string[] },
                  i: number
                ) => (
                  <li key={i}>
                    {f.action || "form"} ({f.fields.length} fields)
                  </li>
                )
              )}
            </ul>
          </div>
        )}
        {parsed.meta &&
          Object.keys(parsed.meta).length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground">Meta tags:</p>
              <p className="text-xs">
                {Object.keys(parsed.meta).slice(0, 5).join(", ")}
              </p>
            </div>
          )}
      </div>
    );
  } catch {
    return (
      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
        {content.substring(0, 500)}
        {content.length > 500 ? "..." : ""}
      </p>
    );
  }
}

function KnowledgeGraph({
  items,
  onSelectNode,
  selectedNode,
}: {
  items: KnowledgeItem[];
  onSelectNode: (item: KnowledgeItem | null) => void;
  selectedNode: KnowledgeItem | null;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 900, height: 700 });
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  useEffect(() => {
    function updateDimensions() {
      if (svgRef.current?.parentElement) {
        const rect = svgRef.current.parentElement.getBoundingClientRect();
        setDimensions({ width: rect.width, height: Math.max(600, rect.width * 0.7) });
      }
    }
    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  // Build graph layout - group by type in clusters
  const { nodes, edges } = buildGraph(items, dimensions.width, dimensions.height);

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-border bg-muted/30">
        <span className="text-xs text-muted-foreground font-medium mr-1">Legend:</span>
        {Object.entries(TYPE_COLORS).map(([type, color]) => {
          const count = items.filter((i) => i.type === type).length;
          if (count === 0) return null;
          return (
            <div key={type} className="flex items-center gap-1.5">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span className="text-xs text-muted-foreground">
                {type} ({count})
              </span>
            </div>
          );
        })}
        <span className="text-xs text-muted-foreground ml-auto">
          Click a node to see details
        </span>
      </div>

      <svg
        ref={svgRef}
        width={dimensions.width}
        height={dimensions.height}
        className="w-full"
        viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
      >
        {/* Edges */}
        {edges.map((edge, i) => {
          const fromNode = nodes.find((n) => n.id === edge.from);
          const toNode = nodes.find((n) => n.id === edge.to);
          if (!fromNode || !toNode) return null;
          return (
            <line
              key={`edge-${i}`}
              x1={fromNode.x}
              y1={fromNode.y}
              x2={toNode.x}
              y2={toNode.y}
              stroke="var(--color-border)"
              strokeWidth={1}
              strokeOpacity={0.4}
            />
          );
        })}

        {/* Cluster labels */}
        {(() => {
          const byType: Record<string, typeof nodes> = {};
          for (const node of nodes) {
            if (!byType[node.type]) byType[node.type] = [];
            byType[node.type].push(node);
          }
          return Object.entries(byType).map(([type, typeNodes]) => {
            const avgX =
              typeNodes.reduce((sum, n) => sum + n.x, 0) / typeNodes.length;
            const minY = Math.min(...typeNodes.map((n) => n.y));
            return (
              <text
                key={`label-${type}`}
                x={avgX}
                y={minY - 18}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px] font-semibold uppercase"
                style={{ pointerEvents: "none" }}
              >
                {type}s ({typeNodes.length})
              </text>
            );
          });
        })()}

        {/* Nodes */}
        {nodes.map((node) => {
          const isHovered = hoveredNode === node.id;
          const isSelected = selectedNode?.id === node.id;
          const color = TYPE_COLORS[node.type] || TYPE_COLORS.other;
          const scale = isHovered || isSelected ? 1.3 : 1;

          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              onClick={() => {
                const item = items.find((i) => i.id === node.id);
                onSelectNode(item || null);
              }}
              onMouseEnter={() => setHoveredNode(node.id)}
              onMouseLeave={() => setHoveredNode(null)}
              className="cursor-pointer"
            >
              <circle
                r={node.radius * scale}
                fill={color}
                fillOpacity={isHovered || isSelected ? 0.9 : 0.7}
                stroke={isSelected ? "white" : color}
                strokeWidth={isSelected ? 2 : 0}
              />
              {(isHovered || isSelected) && (
                <text
                  y={node.radius * scale + 14}
                  textAnchor="middle"
                  className="fill-foreground text-[10px] font-medium"
                  style={{ pointerEvents: "none" }}
                >
                  {node.label.length > 30
                    ? node.label.substring(0, 30) + "..."
                    : node.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function buildGraph(
  items: KnowledgeItem[],
  width: number,
  height: number
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  // Group items by type
  const byType: Record<string, KnowledgeItem[]> = {};
  for (const item of items) {
    if (!byType[item.type]) byType[item.type] = [];
    byType[item.type].push(item);
  }

  const typeKeys = Object.keys(byType);
  const cx = width / 2;
  const cy = height / 2;
  const clusterRadius = Math.min(width, height) * 0.35;

  typeKeys.forEach((type, typeIdx) => {
    const typeItems = byType[type];
    const angle = (typeIdx / typeKeys.length) * 2 * Math.PI - Math.PI / 2;
    const clusterCx = cx + Math.cos(angle) * clusterRadius;
    const clusterCy = cy + Math.sin(angle) * clusterRadius;

    // Place items in a spiral around the cluster center
    const itemRadius = Math.min(100, Math.max(40, typeItems.length * 4));

    typeItems.forEach((item, idx) => {
      const itemAngle = (idx / Math.max(typeItems.length, 1)) * 2 * Math.PI;
      const dist = Math.min(
        itemRadius,
        12 + idx * (itemRadius / Math.max(typeItems.length, 1))
      );
      const nodeRadius = type === "page" ? 7 : 9;

      nodes.push({
        id: item.id,
        label: item.title || item.url || "Untitled",
        type: item.type,
        source: item.source,
        url: item.url,
        x: clusterCx + Math.cos(itemAngle) * dist,
        y: clusterCy + Math.sin(itemAngle) * dist,
        radius: nodeRadius,
      });
    });
  });

  // Create edges: connect features/nav/forms/ctas back to their source pages by URL
  const pageNodes = nodes.filter((n) => n.type === "page");
  const featureNodes = nodes.filter((n) =>
    ["feature", "navigation", "form", "cta"].includes(n.type)
  );

  for (const feature of featureNodes) {
    if (!feature.url) continue;
    const matchingPage = pageNodes.find(
      (p) => p.url && feature.url && feature.url.startsWith(p.url.replace(/\/$/, ""))
    );
    if (matchingPage) {
      edges.push({
        from: matchingPage.id,
        to: feature.id,
        label: "contains",
      });
    }
  }

  // Connect pages that share the same base path
  for (let i = 0; i < pageNodes.length; i++) {
    for (let j = i + 1; j < pageNodes.length; j++) {
      const a = pageNodes[i];
      const b = pageNodes[j];
      if (a.url && b.url) {
        try {
          const urlA = new URL(a.url);
          const urlB = new URL(b.url);
          const pathA = urlA.pathname.split("/").filter(Boolean);
          const pathB = urlB.pathname.split("/").filter(Boolean);
          if (
            pathA.length > 0 &&
            pathB.length > 0 &&
            pathA[0] === pathB[0] &&
            Math.abs(pathA.length - pathB.length) <= 1
          ) {
            edges.push({ from: a.id, to: b.id, label: "linked" });
          }
        } catch {
          // skip invalid URLs
        }
      }
    }
  }

  return { nodes, edges };
}

function KnowledgeList({
  items,
  onDelete,
  onUpdate,
}: {
  items: KnowledgeItem[];
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: { title?: string; content?: string }) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  function startEdit(item: KnowledgeItem) {
    setEditingId(item.id);
    setEditTitle(item.title || "");
    // For JSON content (crawled pages), show raw JSON; for text content, show as-is
    setEditContent(item.content || "");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle("");
    setEditContent("");
  }

  function saveEdit(id: string) {
    onUpdate(id, {
      title: editTitle.trim() || null as unknown as string,
      content: editContent.trim() || null as unknown as string,
    });
    setEditingId(null);
  }

  return (
    <div className="space-y-2">
      {items.map((item) => {
        const IconComponent = TYPE_ICONS[item.type] || FileText;
        const color = TYPE_COLORS[item.type] || TYPE_COLORS.other;
        const isEditing = editingId === item.id;

        // Get content preview
        let contentPreview = "";
        if (item.content) {
          try {
            const parsed = JSON.parse(item.content);
            if (parsed.headings?.length) {
              contentPreview = parsed.headings.slice(0, 3).join(" | ");
            }
          } catch {
            contentPreview = item.content.substring(0, 120);
          }
        }

        return (
          <div
            key={item.id}
            className="rounded-lg border border-border bg-card px-4 py-3"
          >
            {isEditing ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveEdit(item.id);
                    if (e.key === "Escape") cancelEdit();
                  }}
                  className="w-full rounded-lg border border-border bg-input px-3 py-1.5 text-sm font-medium focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="Title"
                  autoFocus
                />
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") cancelEdit();
                  }}
                  rows={4}
                  className="w-full rounded-lg border border-border bg-input px-3 py-1.5 text-xs font-mono focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary resize-y"
                  placeholder="Content / notes"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => saveEdit(item.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    <Check size={12} />
                    Save
                  </button>
                  <button
                    onClick={cancelEdit}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className="rounded-lg p-2 shrink-0"
                    style={{ backgroundColor: `${color}15` }}
                  >
                    <IconComponent size={16} style={{ color }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">
                      {item.title || item.url || "Untitled"}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span
                        className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
                        style={{
                          backgroundColor: `${color}20`,
                          color,
                        }}
                      >
                        {item.type}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {item.source}
                      </span>
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-primary hover:underline truncate max-w-[200px]"
                        >
                          {item.url}
                        </a>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Calendar size={10} />
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    {contentPreview && (
                      <p className="text-xs text-muted-foreground mt-1 truncate">
                        {contentPreview}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 ml-3 shrink-0">
                  <button
                    onClick={() => startEdit(item)}
                    className="rounded-lg p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                    title="Edit"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => onDelete(item.id)}
                    className="rounded-lg p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SelectedNodePanel({
  node,
  onClose,
  onDelete,
  onUpdate,
}: {
  node: KnowledgeItem;
  onClose: () => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: { title?: string; content?: string }) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(node.title || "");
  const [editContent, setEditContent] = useState(node.content || "");

  // Reset form when node changes
  useEffect(() => {
    setEditTitle(node.title || "");
    setEditContent(node.content || "");
    setIsEditing(false);
  }, [node.id]);

  function handleSave() {
    onUpdate(node.id, {
      title: editTitle.trim() || null as unknown as string,
      content: editContent.trim() || null as unknown as string,
    });
    setIsEditing(false);
  }

  return (
    <div className="fixed inset-0 sm:inset-y-0 sm:left-auto sm:right-0 w-full sm:w-96 bg-card border-l border-border shadow-xl z-50 overflow-y-auto">
      <div className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold">Item Details</h3>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="text-muted-foreground hover:text-primary p-1 rounded transition-colors"
              title="Edit"
            >
              <Pencil size={14} />
            </button>
            <button
              onClick={() => { onDelete(node.id); onClose(); }}
              className="text-muted-foreground hover:text-destructive p-1 rounded transition-colors"
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground p-1 rounded transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="space-y-3">
          <div>
            <p className="text-xs text-muted-foreground uppercase mb-1">Title</p>
            {isEditing ? (
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-lg border border-border bg-input px-3 py-1.5 text-sm font-medium focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                autoFocus
              />
            ) : (
              <p className="text-sm font-medium">
                {node.title || "Untitled"}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
              style={{
                backgroundColor: `${TYPE_COLORS[node.type] || TYPE_COLORS.other}20`,
                color: TYPE_COLORS[node.type] || TYPE_COLORS.other,
              }}
            >
              {node.type}
            </span>
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
              style={{
                backgroundColor: `${SOURCE_COLORS[node.source] || "#6b7280"}20`,
                color: SOURCE_COLORS[node.source] || "#6b7280",
              }}
            >
              {node.source}
            </span>
          </div>
          {node.url && (
            <div>
              <p className="text-xs text-muted-foreground uppercase mb-1">URL</p>
              <a
                href={node.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary hover:underline break-all"
              >
                {node.url}
              </a>
            </div>
          )}
          {(node.content || isEditing) && (
            <div>
              <p className="text-xs text-muted-foreground uppercase mb-1">
                Content
              </p>
              {isEditing ? (
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  rows={8}
                  className="w-full rounded-lg border border-border bg-input px-3 py-1.5 text-xs font-mono focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary resize-y"
                />
              ) : (
                <ContentPreview content={node.content!} />
              )}
            </div>
          )}
          <div>
            <p className="text-xs text-muted-foreground uppercase mb-1">
              Created
            </p>
            <p className="text-sm">
              {new Date(node.created_at).toLocaleString()}
            </p>
          </div>
          {isEditing && (
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Check size={12} />
                Save
              </button>
              <button
                onClick={() => {
                  setIsEditing(false);
                  setEditTitle(node.title || "");
                  setEditContent(node.content || "");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
