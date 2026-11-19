// app/(app)/page.tsx
export default function DashboardPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {["Today's sales", "Orders", "Milk collected", "Needs attention"].map((label) => (
          <div key={label} className="rounded-2xl bg-white p-5 ring-1 ring-(--line)">
            <div className="text-sm text-(--mute)">{label}</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">0</div>
          </div>
        ))}
      </section>
    </div>
  );
}