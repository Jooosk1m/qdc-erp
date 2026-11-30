"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, label } from "@/components/ui";
import PageHeader from "@/components/PageHeader";
import { EmptyState, ListSkeleton } from "../purchasing/shared";
import type { RoleName } from "@/lib/api";
import RequisitionFilters from "./RequisitionFilters";
import RequisitionTable from "./RequisitionTable";
import { inRange, type DateRange, type RequisitionRow } from "./types";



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
  const router = useRouter();
  const status = useSearchParams().get("status") ?? "";
  const { data, error,reload } = useLoad<RequisitionRow[]>("/api/requisitions");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [range, setRange] = useState<DateRange>("all");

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
  const departments = [...new Set(all.map((r) => r.department.name))].sort();
  const filtering = !!(search || department || range !== "all" || status);

  function clearFilters() {
    setSearch(""); setDepartment(""); setRange("all");
  }

  return (
    <>
      <PageHeader title="Requisitions">
        {role === "REQUESTOR" && (
          <Link href="/requisitions/new" className={btnPrimary}><Plus className="size-4" aria-hidden /> New requisition</Link>
        )}
      </PageHeader>

      <RequisitionFilters
        status={status} counts={counts} total={all.length}
        onStatus={(value) => {
          router.push(value ? `/requisitions?status=${value}` : "/requisitions", { scroll: false });
        }}
        search={search} onSearch={setSearch}
        departments={departments} department={department} onDepartment={setDepartment}
        range={range} onRange={setRange}
        onExport={() => exportCsv(filtered)} exportDisabled={filtered.length === 0}
      />

      {error && <ErrorNote retry={reload}>{error}</ErrorNote>}
      {!data && !error && <ListSkeleton/>}

      {data && (
        <div className="min-w-0">
          {filtered.length === 0 ? (
            <EmptyState>
              <p>{all.length === 0 ? "No requisitions yet." : "No requisitions match these filters."}</p>
              {filtering ? <Link href="/requisitions" onClick={clearFilters} className={btnSecondary}>Clear filters</Link>
                : role === "REQUESTOR" ? <Link href="/requisitions/new" className={btnPrimary}>New requisition</Link>
                : <button onClick={reload} className={btnSecondary}>Refresh requisitions</button>}
            </EmptyState>
          ) : (
            <RequisitionTable key={JSON.stringify([status,search,department,range])} rows={filtered} exportRows={exportCsv} />
          )}
        </div>
      )}
    </>
  );
}
