import { Skeleton } from "@/components/skeleton";

export function AuditDetailSkeleton() {
  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Skeleton className="h-4 w-32" />
      {/* Title */}
      <Skeleton variant="heading" />
      {/* Score + summary stat cards */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-5 space-y-2"
          >
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-8 w-12" />
          </div>
        ))}
      </div>
      {/* Summary block */}
      <Skeleton variant="card" className="h-20 p-5" />
      {/* Journey rows */}
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} variant="card" className="h-16" />
      ))}
    </div>
  );
}
