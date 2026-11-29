type Stat = { label: string; value: number; note: string };

export default function StatsStrip({ stats }: { stats: Stat[] }) {
  return (
    <dl className="mb-6 grid grid-cols-2 gap-y-4 border-b border-line pb-6 md:grid-cols-4 md:gap-y-0 md:divide-x md:divide-line">
      {stats.map((s, i) => (
        <div key={s.label} className={`md:px-6 ${i === 0 ? "md:pl-0" : ""}`}>
          <dt className="text-sm text-ink-muted">{s.label}</dt>
          <dd className="mt-1 font-mono text-3xl font-medium tabular-nums">{String(s.value).padStart(2, "0")}</dd>
          <dd className="mt-1 text-xs text-ink-muted">{s.note}</dd>
        </div>
      ))}
    </dl>
  );
}
