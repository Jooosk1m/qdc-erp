import type { ReactNode } from "react";

export const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-[15px] font-medium touch-manipulation " +
  "outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-60";
export const btnPrimary = `${btn} bg-accent text-white hover:bg-shell`;
export const btnSecondary = `${btn} border border-line bg-surface hover:bg-ground`;
export const btnDanger = `${btn} border border-red-300 bg-surface text-red-700 hover:bg-red-50`;
export const input =
  "min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-accent";

const STATUS_STYLE: Record<string, string> = {};
for (const status of ["APPROVED","READY_TO_ISSUE","ACKNOWLEDGED","ACTIVE","RECEIVED"]) STATUS_STYLE[status]="bg-pick text-accent";
for (const status of ["PENDING","RETURNED","ON_HOLD","PARTIALLY_RECEIVED","OPEN"]) STATUS_STYLE[status]="bg-amber-100 text-harvest";
for (const status of ["VOID","CANCELLED","REJECTED"]) STATUS_STYLE[status]="bg-red-50 text-clay";
for (const status of ["SUBMITTED","PREPARED","SENT","ORDERED"]) STATUS_STYLE[status]="bg-teal-50 text-info";

export const label = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
export const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" }) : "—";
export const fmtQty = (v: string | number) => Number(v).toLocaleString("en-PH", { maximumFractionDigits: 2 });

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? "bg-sage text-ink-muted"}`}>
      {label(status)}
    </span>
  );
}

export function ErrorNote({ children,retry }: { children: ReactNode; retry?:()=>void }) {
  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {children}{retry && <button type="button" onClick={retry} className="ml-3 font-semibold underline">Try again</button>}
    </p>
  );
}

export const fmtMoney = (v: string | number) =>
  Number(v).toLocaleString("en-PH", { style: "currency", currency: "PHP" });
