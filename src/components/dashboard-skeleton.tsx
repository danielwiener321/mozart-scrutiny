import { Skeleton } from "@/components/skeleton";

export function DashboardSkeleton() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <Skeleton variant="heading" className="w-40" />
        <Skeleton className="h-4 w-48 mt-2" />
      </div>

      {/* Health Score + Stats */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {/* Score ring placeholder */}
        <div className="col-span-2 sm:col-span-1 flex flex-col items-center justify-center rounded-xl border border-border bg-card p-6">
          <Skeleton variant="circle" className="h-28 w-28 sm:h-32 sm:w-32" />
          <Skeleton className="h-4 w-24 mt-3" />
        </div>
        {/* 3 stat cards */}
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-4 sm:p-6"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-10" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-6">
            <Skeleton className="h-4 w-32 mb-4" />
            <Skeleton variant="chart" />
          </div>
        ))}
      </div>

      {/* Charts Row 2 */}
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-6">
            <Skeleton className="h-4 w-32 mb-4" />
            <Skeleton variant="chart" />
          </div>
        ))}
      </div>

      {/* Recent Audits */}
      <div className="rounded-xl border border-border bg-card p-6">
        <Skeleton className="h-4 w-28 mb-4" />
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3"
            >
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
              <div className="flex items-center gap-3">
                <Skeleton variant="badge" />
                <Skeleton className="h-4 w-8" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
