"use client";

import { useState } from "react";
import Link from "next/link";
import { useAction, useLoad } from "@/lib/client";
import { btnDanger, btnPrimary, btnSecondary, ErrorNote, fmtDate, fmtMoney, fmtQty, input, label, StatusBadge } from "@/components/ui";
import type { RoleName } from "@/lib/api";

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
  const rows = (list.data ?? []).filter((p) => !filter || p.status === filter);

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f} onClick={() => setFilter(f)}
            className={`inline-flex min-h-9 items-center rounded-full border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              filter === f ? "border-shell bg-shell text-shell-ink" : "border-line bg-surface hover:bg-ground"
            }`}
          >
            {f ? label(f) : "All"}
          </button>
        ))}
      </nav>
      {list.error && <ErrorNote>{list.error}</ErrorNote>}
      {list.loading && <p className="text-ink-muted">Loading…</p>}
      {list.data && rows.length === 0 && <p className="text-ink-muted">No purchase orders here.</p>}
      {rows.map((p) => <PoCard key={p.id} p={p} role={role} reload={list.reload} />)}
    </div>
  );
}

function PoCard({ p, role, reload }: { p: Po; role: RoleName; reload: () => void }) {
  const [expected, setExpected] = useState("");
  const { busy, error, run } = useAction(reload);
  const isBuyer = role === "STOREKEEPER" || role === "FINANCE" || role === "ADMIN";
  const canReceive = (role === "STOREKEEPER" || role === "ADMIN") && (p.status === "SENT" || p.status === "PARTIALLY_RECEIVED");

  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold">{p.poNumber}</h2>
        <StatusBadge status={p.status} />
        <span className="text-sm text-ink-muted">{p.supplier.name} · {fmtMoney(p.totalAmount)}</span>
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        Created {fmtDate(p.createdAt)} · Ordered {fmtDate(p.orderDate)} · Expected {fmtDate(p.expectedDate)}
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-120 text-left text-sm">
          <thead className="border-b border-line text-ink-muted">
            <tr>
              <th className="py-2 pr-4 font-medium">Item</th>
              <th className="py-2 pr-4 text-right font-medium">Ordered</th>
              <th className="py-2 pr-4 text-right font-medium">Received</th>
              <th className="py-2 text-right font-medium">Unit price</th>
            </tr>
          </thead>
          <tbody>
            {p.items.map((i) => (
              <tr key={i.id} className="border-b border-line last:border-0">
                <td className="py-2 pr-4">{i.item.name}</td>
                <td className="py-2 pr-4 text-right">{fmtQty(i.qtyOrdered)}</td>
                <td className="py-2 pr-4 text-right">{fmtQty(i.qtyReceived)}</td>
                <td className="py-2 text-right">{fmtMoney(i.unitPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {isBuyer && p.status === "DRAFT" && (
          <>
            <input aria-label="Expected delivery date" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} className={`${input} w-auto`} />
            <button disabled={busy} onClick={() => run(`/api/purchase-orders/${p.id}/send`, { expectedDate: expected || undefined })} className={btnPrimary}>Send to supplier</button>
          </>
        )}
        {canReceive && <Link href={`/receiving?po=${p.id}`} className={btnSecondary}>Receive delivery</Link>}
        {isBuyer && (p.status === "DRAFT" || p.status === "SENT") && (
          <button disabled={busy} onClick={() => run(`/api/purchase-orders/${p.id}/cancel`, undefined, "Cancel this purchase order? The request goes back to Approved.")} className={btnDanger}>Cancel PO</button>
        )}
      </div>
    </section>
  );
}
