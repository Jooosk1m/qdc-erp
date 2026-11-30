"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useLoad } from "@/lib/client";
import { btnPrimary, ErrorNote, label } from "@/components/ui";
import { STATUSES } from "@/components/requisitions/types";
import { EmptyState,ListSkeleton } from "@/components/purchasing/shared";
import { ClipboardList } from "lucide-react";
import PageHeader from "@/components/PageHeader";

type Summary = {
  role: string;
  requisitionsByStatus: Record<string, number>;
  openReplenishmentRequests?: number;
  openPurchaseOrders?: number;
  lowStockCount?: number;
};

const awaitingAction: Record<string, string[]> = {
  REQUESTOR: ["RETURNED","READY_TO_ISSUE","DRAFT"],
  ADMIN: ["SUBMITTED","APPROVED","PENDING","READY_TO_ISSUE"],
  DEPT_HEAD: ["SUBMITTED"],
  STOREKEEPER: ["APPROVED", "PENDING", "READY_TO_ISSUE"],
};

export default function Dashboard() {
  const { data, error,reload } = useLoad<Summary>("/api/dashboard");
  const counts = data?.requisitionsByStatus ?? {};
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const open = total - (counts.CLOSED ?? 0) - (counts.CANCELLED ?? 0);
  const operations = [
    { label: "Open replenishments", value: data?.openReplenishmentRequests, href: "/purchasing/replenishment" },
    { label: "Open purchase orders", value: data?.openPurchaseOrders, href: "/purchasing/purchase-orders" },
    { label: "At or below reorder point", value: data?.lowStockCount, href: "/inventory?low=1" },
  ].filter(entry => entry.value !== undefined);

  const active = STATUSES.filter(status => counts[status] > 0);
  const empty = STATUSES.filter(status => !counts[status]);
  const action = awaitingAction[data?.role ?? ""] ?? [];
  const prioritized = [...active.filter(s => action.includes(s)), ...active.filter(s => !action.includes(s))];

  function statusRow(status: string) {
    const count = counts[status] ?? 0;
    const attention = count > 0 && action.includes(status);
    return (
      <li key={status}>
        <Link href={`/requisitions?status=${status}`} className="flex min-h-12 items-center gap-3 border-b border-line px-1 text-sm hover:bg-pick/40 focus-visible:outline-offset-0">
          <span className="flex-1 font-medium">{label(status)}</span>
          {attention && <span className="text-xs font-medium text-amber-800">Needs attention</span>}
          <span className="min-w-8 text-right font-semibold">{count}</span>
        </Link>
      </li>
    );
  }

  const verbs:Record<string,string> = {DRAFT:"Finish draft requisitions",RETURNED:"Revise returned requisitions",SUBMITTED:"Review submitted requisitions",APPROVED:"Reserve approved supplies",PENDING:"Check pending reservations",READY_TO_ISSUE:data?.role==="REQUESTOR"?"Check supplies ready for collection":"Prepare supplies for issue"};
  const tasks=action.filter(status=>counts[status]>0).map(status=>({label:verbs[status],value:counts[status],href:`/requisitions?status=${status}`}));
  if(data?.lowStockCount) tasks.push({label:"Review low stock",value:data.lowStockCount,href:"/inventory?low=1"});
  if(data?.openReplenishmentRequests) tasks.push({label:"Review open replenishments",value:data.openReplenishmentRequests,href:"/purchasing/replenishment"});
  if(data?.openPurchaseOrders) tasks.push({label:"Track open purchase orders",value:data.openPurchaseOrders,href:"/purchasing/purchase-orders"});
  return (
    <>
      <PageHeader title="Dashboard">
        {data?.role==="REQUESTOR"?<Link href="/requisitions/new" className={btnPrimary}><Plus size={16}/>New requisition</Link>:tasks[0] && <Link href={tasks[0].href} className={btnPrimary}>{tasks[0].label}</Link>}
      </PageHeader>
      {error?<ErrorNote retry={reload}>{error}</ErrorNote>:!data?<ListSkeleton/>:<>
        <div className="mb-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(16rem,1fr)]">
          <section className="overflow-hidden rounded-xl border border-line bg-surface">
            <h2 className="flex items-center gap-3 border-b border-line bg-sage px-5 py-4 text-lg font-semibold"><ClipboardList size={20} aria-hidden/>Work queue</h2>
            {tasks.length?<ul className="divide-y divide-line">{tasks.map(t=><li key={t.href}><Link className="flex min-h-14 items-center justify-between gap-4 px-5 hover:bg-ground" href={t.href}>
              <span className="font-medium">{t.label}</span><span className="rounded-md bg-ground px-2.5 py-1 text-sm font-semibold text-soil">{t.value}</span></Link></li>)}</ul>:
              <EmptyState>No work is waiting in this queue. <Link href="/requisitions" className="font-semibold underline">View requisitions</Link></EmptyState>}
          </section>
          <section className="border-t-2 border-soil pt-4"><h2 className="text-lg font-semibold">Supply overview</h2>
            <dl className="mt-4 flex gap-8"><div><dt className="text-sm text-ink-muted">Open requisitions</dt><dd className="page-title text-5xl">{open}</dd></div><div><dt className="text-sm text-ink-muted">Total</dt><dd className="page-title text-5xl">{total}</dd></div></dl>
            <ul className="mt-4 divide-y divide-line">{operations.map(entry=><li key={entry.href}><Link href={entry.href} className="flex min-h-11 items-center justify-between gap-2 text-sm hover:underline">{entry.label}<strong>{entry.value}</strong></Link></li>)}</ul>
          </section>
        </div>
        <section className="max-w-4xl border-t border-line pt-4"><h2 className="mb-2 text-lg font-semibold">Requisitions by status</h2>
          {active.length?<ul>{prioritized.map(statusRow)}</ul>:<p>No requisitions yet.</p>}
          {empty.length>0 && <details><summary className="w-fit py-3 text-sm text-ink-muted">Empty statuses ({empty.length})</summary><ul>{empty.map(statusRow)}</ul></details>}
        </section>
      </>}
    </>
  );
}
