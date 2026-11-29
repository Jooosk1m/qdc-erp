import Link from "next/link";
import { label } from "@/components/ui";
import { STATUSES } from "./types";

type Props = { active: string; total: number; counts: Record<string, number> };

export default function StatusTabs({ active, total, counts }: Props) {
  const tab = (on: boolean) =>
    `inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
      on ? "border-emerald-300 bg-emerald-100 font-medium text-emerald-950" : "border-transparent text-ink-muted hover:bg-surface"
    }`;
  const count = (n: number) => <span className="rounded bg-black/5 px-1.5 text-xs tabular-nums">{n}</span>;

  return (
    <nav aria-label="Filter by status" className="mb-4 flex gap-1 overflow-x-auto pb-1">
      <Link href="/requisitions" aria-current={!active ? "page" : undefined} className={tab(!active)}>All {count(total)}</Link>
      {STATUSES.map((s) => (
        <Link key={s} href={`/requisitions?status=${s}`} aria-current={active === s ? "page" : undefined} className={tab(active === s)}>
          {label(s)} {count(counts[s] ?? 0)}
        </Link>
      ))}
    </nav>
  );
}
