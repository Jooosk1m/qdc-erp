import { Download, Search } from "lucide-react";
import { btnSecondary, input, label } from "@/components/ui";
import { STATUSES, DATE_RANGES, type DateRange } from "./types";

type Props = {
  status: string;
  counts: Record<string, number>;
  total: number;
  onStatus: (value: string) => void;
  search: string;
  onSearch: (v: string) => void;
  departments: string[];
  department: string;
  onDepartment: (v: string) => void;
  range: DateRange;
  onRange: (v: DateRange) => void;
  onExport: () => void;
  exportDisabled: boolean;
};

export default function RequisitionFilters(p: Props) {
  const extraFilters = [p.department, DATE_RANGES.find(([value]) => p.range !== "all" && value === p.range)?.[1]].filter(Boolean);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <div className="relative min-w-[min(100%,16rem)] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input
          type="search" aria-label="Search requisitions" placeholder="Search RF number, purpose, or requestor…"
          value={p.search} onChange={(e) => p.onSearch(e.target.value)} className={`${input} pl-9`}
        />
      </div>
      <div className="flex max-w-full flex-wrap items-center gap-2">
        <select aria-label="Status" value={p.status} onChange={e => p.onStatus(e.target.value)} className={`${input} w-auto`}>
          <option value="">All statuses ({p.total})</option>
          {STATUSES.map(s => <option key={s} value={s}>{label(s)} ({p.counts[s] ?? 0})</option>)}
        </select>
        <button type="button" onClick={p.onExport} disabled={p.exportDisabled} className={btnSecondary}><Download size={16} aria-hidden />CSV</button>
      </div>
      <details className="w-full border-t border-line">
        <summary className="w-fit cursor-pointer py-3 text-sm font-medium text-ink-muted">
          Department and date{extraFilters.length > 0 && ` · ${extraFilters.join(" · ")}`}
        </summary>
        <div className="flex flex-wrap gap-2 pb-2">
          <select aria-label="Department" value={p.department} onChange={(e) => p.onDepartment(e.target.value)} className={`${input} w-auto`}>
            <option value="">All departments</option>
            {p.departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select aria-label="Date" value={p.range} onChange={(e) => p.onRange(e.target.value as DateRange)} className={`${input} w-auto`}>
            {DATE_RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </details>
    </div>
  );
}
