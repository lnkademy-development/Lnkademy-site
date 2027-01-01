/**
 * What a list shows when it has nothing to show.
 *
 * A list that renders nothing looks broken rather than empty, and a heading
 * over blank space reads like a failed load. This is the shared shape: a
 * short title, one line that says what would appear here, and an optional
 * action. Server-safe, so it can be used from a server component.
 */
export function EmptyState({
  title,
  description,
  icon,
  action,
  compact = false,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`text-center ${compact ? "py-8 px-4" : "py-12 px-6"} rounded-xl border border-dashed border-border bg-surface-alt/40`}
    >
      {icon ? <div className="flex justify-center mb-3 text-text-muted">{icon}</div> : null}
      <p className="font-medium text-text">{title}</p>
      {description ? <p className="text-sm text-text-muted mt-1">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
