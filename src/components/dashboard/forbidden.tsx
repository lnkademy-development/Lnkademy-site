import { ShieldAlert } from "lucide-react";

export function Forbidden({ title }: { title?: string }) {
  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="bg-surface border border-border rounded-2xl p-8 text-center">
        <ShieldAlert className="w-10 h-10 text-error mx-auto mb-3" />
        <h1 className="text-lg font-bold text-text">{title ?? "Access Denied"}</h1>
        <p className="text-sm text-text-muted mt-1">
          You do not have permission to view this section.
        </p>
      </div>
    </div>
  );
}
