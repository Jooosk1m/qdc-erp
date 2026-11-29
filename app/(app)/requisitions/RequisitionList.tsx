"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useLoad } from "@/lib/client";
import { btnPrimary, ErrorNote, fmtDate, label, StatusBadge } from "@/components/ui";
import type { RoleName } from "@/lib/api";

type Row = {
  id: number;
  rfNumber: string;
  status: string;
  purpose: string;
  createdAt: string;
  requestedBy: { fullName: string };
  department: { name: string };
};

const STATUSES = ["DRAFT", "SUBMITTED", "RETURNED", "APPROVED", "PENDING", "READY_TO_ISSUE", "CLOSED", "CANCELLED"];

export default function RequisitionList({ role }: { role: RoleName }) {
  const status = useSearchParams().get("status") ?? "";
  const { data, error } = useLoad<Row[]>("/api/requisitions");
  const rows = (data ?? []).filter((r) => !status || r.status === status);

  const chip = (active: boolean) =>
    `inline-flex min-h-9 items-center rounded-full border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${
      active ? "border-shell bg-shell text-shell-ink" : "border-line bg-surface hover:bg-ground"
    }`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          <Link href="/requisitions" className={chip(!status)}>All</Link>
          {STATUSES.map((s) => (
            <Link key={s} href={`/requisitions?status=${s}`} className={chip(status === s)}>{label(s)}</Link>
          ))}
        </nav>
        {role === "REQUESTOR" && (
          <Link href="/requisitions/new" className={btnPrimary}>
            <Plus className="size-4" aria-hidden /> New requisition
          </Link>
        )}
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {!data && !error && <p className="text-ink-muted">Loading…</p>}
      {data && rows.length === 0 && <p className="text-ink-muted">No requisitions here.</p>}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-160 text-left text-sm">
            <thead className="border-b border-line text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">RF no.</th>
                <th className="px-4 py-3 font-medium">Purpose</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Requested by</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/requisitions/${r.id}`} className="underline-offset-2 hover:underline focus-visible:underline">
                      {r.rfNumber}
                    </Link>
                  </td>
                  <td className="max-w-64 truncate px-4 py-3">{r.purpose}</td>
                  <td className="px-4 py-3">{r.department.name}</td>
                  <td className="px-4 py-3">{r.requestedBy.fullName}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3">{fmtDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
