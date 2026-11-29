export type RequisitionRow = {
  id: number;
  rfNumber: string;
  status: string;
  purpose: string;
  createdAt: string;
  requestedBy: { fullName: string };
  department: { name: string };
  items: { id: number }[];
};

export const STATUSES = ["DRAFT", "SUBMITTED", "RETURNED", "APPROVED", "PENDING", "READY_TO_ISSUE", "CLOSED", "CANCELLED"] as const;

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

export type DateRange = "all" | "today" | "7d" | "30d" | "month";
export const DATE_RANGES: [DateRange, string][] = [
  ["all", "All dates"],
  ["today", "Today"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["month", "This month"],
];

export function inRange(iso: string, range: DateRange, now: number) {
  if (range === "all") return true;
  const d = new Date(iso);
  const n = new Date(now);
  if (range === "today") return d.toDateString() === n.toDateString();
  if (range === "month") return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
  return now - d.getTime() <= (range === "7d" ? 7 : 30) * 86_400_000;
}
