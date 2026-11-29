import { Download, Search } from "lucide-react";
import { input } from "@/components/ui";
import { DATE_RANGES, type DateRange } from "./types";

type Props = {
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
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <div className="relative min-w-60 max-w-sm flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input
          type="search" aria-label="Search requisitions" placeholder="Search RF number, purpose, or requestor…"
          value={p.search} onChange={(e) => p.onSearch(e.target.value)} className={`${input} pl-9`}
        />
      </div>
      <div className="ml-auto flex items-center gap-3">
        <select aria-label="Department" value={p.department} onChange={(e) => p.onDepartment(e.target.value)} className={`${input} w-auto`}>
          <option value="">All departments</option>
          {p.departments.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select aria-label="Date" value={p.range} onChange={(e) => p.onRange(e.target.value as DateRange)} className={`${input} w-auto`}>
          {DATE_RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
    </div>
  );
}
