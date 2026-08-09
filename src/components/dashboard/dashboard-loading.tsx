export function DashboardLoading() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 animate-pulse">
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-6">
        <div className="h-14 w-14 rounded-2xl bg-surface-muted" />
        <div className="flex-1 space-y-2">
          <div className="h-5 w-56 rounded bg-surface-muted" />
          <div className="h-3 w-72 rounded bg-surface-muted" />
        </div>
        <div className="h-9 w-32 rounded-xl bg-surface-muted" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border bg-surface p-5 space-y-3">
            <div className="h-4 w-20 rounded bg-surface-muted" />
            <div className="h-8 w-16 rounded bg-surface-muted" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-surface p-6 space-y-3">
        <div className="h-5 w-40 rounded bg-surface-muted" />
        <div className="h-24 rounded-xl bg-surface-muted" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border bg-surface p-6 space-y-3">
              <div className="h-5 w-40 rounded bg-surface-muted" />
              <div className="h-24 rounded-xl bg-surface-muted" />
            </div>
          ))}
        </div>
        <div className="space-y-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border bg-surface p-6 space-y-3">
              <div className="h-5 w-32 rounded bg-surface-muted" />
              <div className="h-20 rounded-xl bg-surface-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
