"use client";

import { useState } from "react";
import Link from "next/link";
import { useAction, useLoad } from "@/lib/client";
import { btnDanger, btnPrimary, ErrorNote, fmtDate, fmtMoney, fmtQty, input, StatusBadge } from "@/components/ui";
import type { RoleName } from "@/lib/api";
import PurchasingCard from "./PurchasingCard";
import Records from "../Records";
import { EmptyState, StatusFilter, ListSkeleton } from "./shared";

type Po = {
  id: number;
  poNumber: string;
  status: string;
  totalAmount: string;
  orderDate: string | null;
  expectedDate: string | null;
  createdAt: string;
  supplier: { name: string };
  items: { id: number; qtyOrdered: string; qtyReceived: string; unitPrice: string; item: { name: string } }[];
};

const FILTERS = ["", "DRAFT", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"];

export default function PurchaseOrderList({ role }: { role: RoleName }) {
  const [filter, setFilter] = useState("");
  const list = useLoad<Po[]>("/api/purchase-orders");
  const all = list.data ?? [];
  const rows = all.filter((p) => !filter || p.status === filter);
  const counts: Record<string, number> = { "": all.length };
  all.forEach((p) => { counts[p.status] = (counts[p.status] ?? 0) + 1; });

  return (
    <div className="purchasing-list flex w-full min-w-0 flex-col gap-5">
      <StatusFilter filters={FILTERS} value={filter} onChange={setFilter} counts={counts} />
      {list.error && <ErrorNote retry={list.reload}>{list.error}</ErrorNote>}
      {list.loading && <ListSkeleton />}
      {list.data && rows.length === 0 && <EmptyState>No purchase orders in this view. {filter?<button onClick={()=>setFilter("")} className="underline">Clear status filter</button>:<Link className="underline" href="/purchasing/replenishment">View replenishment requests</Link>}</EmptyState>}
      {rows.map((p) => <PoCard key={p.id} p={p} role={role} reload={list.reload} />)}
    </div>
  );
}

function PoCard({ p, role, reload }: { p: Po; role: RoleName; reload: () => void }) {
  const [expected, setExpected] = useState("");
  const { busy, error, run } = useAction(reload);
  const isBuyer = role === "STOREKEEPER" || role === "FINANCE" || role === "ADMIN";
  const canReceive = (role === "STOREKEEPER" || role === "ADMIN") && (p.status === "SENT" || p.status === "PARTIALLY_RECEIVED");
  const canSend = isBuyer && p.status === "DRAFT";
  const canCancel = isBuyer && (p.status === "DRAFT" || p.status === "SENT");

  const ordered = p.items.reduce((s, i) => s + Number(i.qtyOrdered), 0);
  const received = p.items.reduce((s, i) => s + Number(i.qtyReceived), 0);
  const pct = ordered > 0 ? Math.min(100, Math.round((received / ordered) * 100)) : 0;
  const showProgress = p.status !== "DRAFT" && p.status !== "CANCELLED";

  return (
    <PurchasingCard number={p.poNumber} summary={
      <>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold">{p.poNumber}</h2>
            <StatusBadge status={p.status} />
          </div>
          <p className="mt-0.5 text-sm text-ink-muted">{p.supplier.name}</p>
        </div>
        <p className="text-right">
          <span className="block text-xs uppercase tracking-wide text-ink-muted">Total</span>
          <span className="text-xl font-semibold tabular-nums">{fmtMoney(p.totalAmount)}</span>
        </p>
      </>
    }>

      <dl className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-ground px-4 py-3 text-sm sm:grid-cols-3">
        {[["Created", p.createdAt], ["Ordered", p.orderDate], ["Expected", p.expectedDate]].map(([k, v]) => (
          <div key={k}>
            <dt className="text-ink-muted">{k}</dt>
            <dd className="font-medium">{fmtDate(v)}</dd>
          </div>
        ))}
      </dl>

      {showProgress && (
        <div className="mt-4">
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="text-ink-muted">Received</span>
            <span className="font-medium tabular-nums">{pct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-ground" role="progressbar" aria-label="Received" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-green-600 transition-[width]" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <div className="mt-5"><Records rows={p.items} noun="order line" defaultPageSize={Math.max(1,p.items.length)} columns={[
        {name:"Item",value:i=>i.item.name},{name:"Ordered",value:i=>Number(i.qtyOrdered),render:i=>fmtQty(i.qtyOrdered)},
        {name:"Received",value:i=>Number(i.qtyReceived),render:i=>fmtQty(i.qtyReceived)},
        {name:"Unit price",value:i=>Number(i.unitPrice),render:i=>fmtMoney(i.unitPrice)},
      ]}/></div>

      {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}

      {(canSend || canReceive || canCancel) && (
        <footer className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          {canSend && (
            <>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-ink-muted">Expected delivery</span>
                <input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} className={`${input} w-auto`} />
              </label>
              <button disabled={busy} onClick={() => run(`/api/purchase-orders/${p.id}/send`, { expectedDate: expected || undefined })} className={btnPrimary}>
                {busy ? "Sending…" : "Send to supplier"}
              </button>
            </>
          )}
          {canReceive && <Link href={`/receiving?po=${p.id}`} className={btnPrimary}>Receive delivery</Link>}
          {canCancel && (
            <button disabled={busy} onClick={() => run(`/api/purchase-orders/${p.id}/cancel`, undefined, "Cancel this purchase order? The request goes back to Approved.")} className={`${btnDanger} sm:ml-auto`}>
              Cancel PO
            </button>
          )}
        </footer>
      )}
    </PurchasingCard>
  );
}