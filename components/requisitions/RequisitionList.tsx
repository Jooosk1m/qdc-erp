"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ClipboardList, Plus } from "lucide-react";
import { useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, label } from "@/components/ui";
import PageHeader from "@/components/PageHeader";
import Pagination from "@/components/Pagination";
import type { RoleName } from "@/lib/api";
import RequisitionFilters from "./RequisitionFilters";
import RequisitionTable from "./RequisitionTable";
import StatsStrip from "./StatsStrip";
import StatusTabs from "./StatusTabs";
import { inRange, type DateRange, type RequisitionRow } from "./types";

const PAGE_SIZE = 10;

// CSV cells that start with = + - @ can run as formulas in Excel, so they get a leading '
function csvCell(v: string) {
  const safe = /^[=+\-@]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
}

function exportCsv(rows: RequisitionRow[]) {
  const lines = [
    ["RF number", "Purpose", "Department", "Requested by", "Status", "Created"].map(csvCell).join(","),
    ...rows.map((r) =>
      [r.rfNumber, r.purpose, r.department.name, r.requestedBy.fullName, label(r.status), r.createdAt.slice(0, 10)].map(csvCell).join(","),
    ),
  ];
  const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "requisitions.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function RequisitionList({ role }: { role: RoleName }) {
  const status = useSearchParams().get("status") ?? "";
  const { data, error } = useLoad<RequisitionRow[]>("/api/requisitions");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [range, setRange] = useState<DateRange>("all");
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());

  const all = data ?? [];
  const counts: Record<string, number> = {};
  for (const r of all) counts[r.status] = (counts[r.status] ?? 0) + 1;

  const q = search.trim().toLowerCase();
  const filtered = all.filter(
    (r) =>
      (!status || r.status === status) &&
      (!department || r.department.name === department) &&
      inRange(r.createdAt, range, now) &&
      (!q || [r.rfNumber, r.purpose, r.requestedBy.fullName].some((v) => v.toLowerCase().includes(q))),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const departments = [...new Set(all.map((r) => r.department.name))].sort();
  const filtering = !!(search || department || range !== "all" || status);

  const on = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  function clearFilters() {
    setSearch(""); setDepartment(""); setRange("all"); setPage(1);
  }

  return (
    <>
      <PageHeader title="Requisitions" description="Manage supply requests from school and agriculture.">
        {role === "REQUESTOR" && (
          <Link href="/requisitions/new" className={btnPrimary}><Plus className="size-4" aria-hidden /> New requisition</Link>
        )}
      </PageHeader>

      <StatsStrip
        stats={[
          { label: "Total requisitions", value: all.length, note: "All requests" },
          { label: "Awaiting approval", value: counts.SUBMITTED ?? 0, note: "Submitted for review" },
          { label: "Ready to issue", value: counts.READY_TO_ISSUE ?? 0, note: "Supplies ready for collection" },
          { label: "Closed", value: counts.CLOSED ?? 0, note: "Issued and received" },
        ]}
      />

      <StatusTabs active={status} total={all.length} counts={counts} />
      <RequisitionFilters
        search={search} onSearch={on(setSearch)}
        departments={departments} department={department} onDepartment={on(setDepartment)}
        range={range} onRange={on(setRange)}
        onExport={() => exportCsv(filtered)} exportDisabled={filtered.length === 0}
      />

      {error && <ErrorNote>{error}</ErrorNote>}
      {!data && !error && <p className="text-ink-muted">Loading…</p>}

      {data && (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-16 text-center">
              <ClipboardList className="size-6 text-ink-muted" aria-hidden />
              <p className="font-medium">{all.length === 0 ? "No requisitions yet." : "No requisitions here."}</p>
              <p className="text-sm text-ink-muted">
                {all.length === 0 && role === "REQUESTOR" ? "Create your first one." : "Try a different status or clear your filters."}
              </p>
              {filtering && (
                status
                  ? <Link href="/requisitions" onClick={clearFilters} className={`${btnSecondary} mt-2`}>Clear filters</Link>
                  : <button onClick={clearFilters} className={`${btnSecondary} mt-2`}>Clear filters</button>
              )}
            </div>
          ) : (
            <RequisitionTable rows={visible} />
          )}
          <Pagination page={safePage} pageCount={pageCount} total={filtered.length} noun="requisition" onPage={setPage} />
        </div>
      )}
    </>
  );
}
