"use client";

import Link from "next/link";
import { useLoad } from "@/lib/client";
import { ErrorNote, StatusBadge } from "@/components/ui";

type Summary = {
  role: string;
  requisitionsByStatus: Record<string, number>;
  openReplenishmentRequests?: number;
  openPurchaseOrders?: number;
  lowStockCount?: number;
};

const STATUSES = ["DRAFT", "SUBMITTED", "RETURNED", "APPROVED", "PENDING", "READY_TO_ISSUE", "CLOSED", "CANCELLED"];
// Statuses that wait on this role.
const ACTION: Record<string, string[]> = {
  REQUESTOR: ["DRAFT", "RETURNED"],
  DEPT_HEAD: ["SUBMITTED"],
  STOREKEEPER: ["APPROVED", "PENDING", "READY_TO_ISSUE"],
};

export default function Dashboard() {
  const { data, error } = useLoad<Summary>("/api/dashboard");
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <p className="text-ink-muted">Loading…</p>;

  const todo = ACTION[data.role] ?? [];
  const todoCount = todo.reduce((n, s) => n + (data.requisitionsByStatus[s] ?? 0), 0);
  const extras = [
    ["Open replenishment requests", data.openReplenishmentRequests, "/purchasing/replenishment"],
    ["Open purchase orders", data.openPurchaseOrders, "/purchasing/purchase-orders"],
    ["Items at or below reorder point", data.lowStockCount, "/inventory?low=1"],
  ].filter((e): e is [string, number, string] => e[1] !== undefined);

  return (
    <div className="flex flex-col gap-6">
      {todoCount > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {todoCount} requisition{todoCount === 1 ? "" : "s"} waiting for your action.
        </p>
      )}

      <section aria-label="Requisitions by status">
        <h2 className="mb-3 text-sm font-semibold text-ink-muted">Requisitions</h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {STATUSES.map((s) => {
            const n = data.requisitionsByStatus[s] ?? 0;
            const hot = n > 0 && todo.includes(s);
            return (
              <li key={s}>
                <Link
                  href={`/requisitions?status=${s}`}
                  className={`flex min-h-24 flex-col justify-between rounded-xl border bg-surface p-4 outline-none transition-colors hover:bg-ground focus-visible:ring-2 focus-visible:ring-accent ${hot ? "border-amber-400" : "border-line"}`}
                >
                  <StatusBadge status={s} />
                  <span className="text-2xl font-semibold">{n}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {extras.length > 0 && (
        <section aria-label="Purchasing and stock">
          <h2 className="mb-3 text-sm font-semibold text-ink-muted">Purchasing and stock</h2>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {extras.map(([name, n, href]) => (
              <li key={name}>
                <Link
                  href={href}
                  className="flex min-h-24 flex-col justify-between rounded-xl border border-line bg-surface p-4 outline-none transition-colors hover:bg-ground focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="text-sm text-ink-muted">{name}</span>
                  <span className="text-2xl font-semibold">{n}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
