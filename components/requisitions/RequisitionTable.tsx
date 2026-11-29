"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, GraduationCap, Sprout } from "lucide-react";
import { fmtDate, StatusBadge } from "@/components/ui";
import { initials, type RequisitionRow } from "./types";

function DeptIcon({ name }: { name: string }) {
  const Icon = /agri/i.test(name) ? Sprout : GraduationCap;
  return <Icon className="size-4 shrink-0 text-ink-muted" aria-hidden />;
}

export default function RequisitionTable({ rows }: { rows: RequisitionRow[] }) {
  const router = useRouter();

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-192 text-left text-sm">
        <thead className="border-b border-line bg-ground/60 text-ink-muted">
          <tr>
            <th className="px-4 py-3 font-medium">RF number</th>
            <th className="px-4 py-3 font-medium">Purpose</th>
            <th className="px-4 py-3 font-medium">Department</th>
            <th className="px-4 py-3 font-medium">Requested by</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="w-10 px-4 py-3"><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const href = `/requisitions/${r.id}`;
            return (
              <tr
                key={r.id}
                onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) router.push(href); }}
                className="cursor-pointer border-b border-line last:border-0 hover:bg-ground/60"
              >
                <td className="px-4 py-4 font-semibold">
                  <Link href={href} className="text-emerald-900 underline-offset-2 hover:underline focus-visible:underline">{r.rfNumber}</Link>
                </td>
                <td className="max-w-72 px-4 py-4">
                  <div className="truncate">{r.purpose}</div>
                  <div className="text-xs text-ink-muted">{r.items.length} item{r.items.length === 1 ? "" : "s"}</div>
                </td>
                <td className="px-4 py-4">
                  <span className="flex items-center gap-2"><DeptIcon name={r.department.name} />{r.department.name}</span>
                </td>
                <td className="px-4 py-4">
                  <span className="flex items-center gap-2">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ground text-[10px] font-semibold text-ink-muted" aria-hidden>{initials(r.requestedBy.fullName)}</span>
                    {r.requestedBy.fullName}
                  </span>
                </td>
                <td className="px-4 py-4"><StatusBadge status={r.status} /></td>
                <td className="px-4 py-4 whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                <td className="px-4 py-4 text-ink-muted"><ChevronRight className="size-4" aria-hidden /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
