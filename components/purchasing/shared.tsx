import { input, label } from "@/components/ui";

export function StatusFilter({
  filters, value, onChange, counts,
}: { filters: string[]; value: string; onChange: (f: string) => void; counts: Record<string, number> }) {
  return (
    <label className="flex flex-wrap items-center gap-3 text-sm font-medium">
      Status
      <select value={value} onChange={event => onChange(event.target.value)} className={`${input} w-auto`}>
        {filters.map(status => (
          <option key={status} value={status}>{status ? label(status) : "All statuses"} ({counts[status] ?? 0})</option>
        ))}
      </select>
    </label>
  );
}

export function ListSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-3" aria-busy="true" role="status" aria-label="Loading records">
      {[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-lg border border-line bg-surface" />)}
    </div>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="empty-state flex items-center gap-5 rounded-xl border border-line bg-surface px-5 py-8"><span aria-hidden className="block size-16 shrink-0 bg-[url('/supply-crate.svg')] bg-contain bg-center bg-no-repeat"/><div className="text-sm text-ink-muted">{children}</div></div>;
}