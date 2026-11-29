import type { ReactNode } from "react";

export const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-[15px] font-medium touch-manipulation " +
  "outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-60";
export const btnPrimary = `${btn} bg-shell text-shell-ink hover:bg-shell-raised`;
export const btnSecondary = `${btn} border border-line bg-surface hover:bg-ground`;
export const btnDanger = `${btn} border border-red-300 bg-surface text-red-700 hover:bg-red-50`;
export const input =
  "min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-accent";

const STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  SUBMITTED: "bg-blue-100 text-blue-800",
  RETURNED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  PENDING: "bg-orange-100 text-orange-800",
  READY_TO_ISSUE: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-gray-200 text-gray-800",
  CANCELLED: "bg-red-100 text-red-800",
  PREPARED: "bg-blue-100 text-blue-800",
  ACKNOWLEDGED: "bg-green-100 text-green-800",
  VOID: "bg-red-100 text-red-800",
};

export const label = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
export const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" }) : "—";
export const fmtQty = (v: string | number) => Number(v).toLocaleString("en-PH", { maximumFractionDigits: 2 });

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? "bg-gray-100 text-gray-700"}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label(status)}
    </span>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {children}
    </p>
  );
}

export const fmtMoney = (v: string | number) =>
  Number(v).toLocaleString("en-PH", { style: "currency", currency: "PHP" });
