"use client";

import { useState } from "react";
import Link from "next/link";
import { useAction, useLoad } from "@/lib/client";
import { btnDanger, btnPrimary, btnSecondary, ErrorNote, fmtDate, fmtMoney, fmtQty, input, label, StatusBadge } from "@/components/ui";
import type { RoleName } from "@/lib/api";

type Repf = {
  id: number;
  repfNumber: string;
  type: string;
  status: string;
  createdAt: string;
  remainingBudget: string | null;
  budgetCheckedAt: string | null;
  decisionNote: string | null;
  requisition: { rfNumber: string } | null;
  items: { id: number; itemId: number; qtyNeeded: string; item: { name: string } }[];
  quotations: {
    id: number;
    quoteDate: string;
    validUntil: string | null;
    totalAmount: string;
    isSelected: boolean;
    supplier: { name: string };
  }[];
};
type Suppliers = { suppliers: { id: number; name: string }[] };

const FILTERS = ["", "OPEN", "APPROVED", "ON_HOLD", "ORDERED", "CLOSED"];
const BUYERS: RoleName[] = ["STOREKEEPER", "FINANCE", "ADMIN"];

export default function ReplenishmentList({ role }: { role: RoleName }) {
  const [filter, setFilter] = useState("");
  const list = useLoad<Repf[]>("/api/replenishment");
  const lookups = useLoad<Suppliers>("/api/lookups");
  const rows = (list.data ?? []).filter((r) => !filter || r.status === filter);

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
      {list.data && rows.length === 0 && <p className="text-ink-muted">No replenishment requests here.</p>}
      {rows.map((r) => (
        <RepfCard key={r.id} r={r} role={role} suppliers={lookups.data?.suppliers ?? []} reload={list.reload} />
      ))}
    </div>
  );
}

function RepfCard({ r, role, suppliers, reload }: { r: Repf; role: RoleName; suppliers: { id: number; name: string }[]; reload: () => void }) {
  const [panel, setPanel] = useState<"hold" | "quote" | "reopen" | null>(null);
  const { busy, error, run } = useAction(() => { setPanel(null); reload(); });

  const base = `/api/replenishment/${r.id}`;
  const isBuyer = BUYERS.includes(role);
  const canCheck = (role === "FINANCE" || role === "ADMIN") && r.status === "OPEN";
  const canDecide = (role === "PRESIDENT" || role === "ADMIN") && r.status === "OPEN" && !!r.budgetCheckedAt;
  const selected = r.quotations.find((q) => q.isSelected);

  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold">{r.repfNumber}</h2>
        <StatusBadge status={r.status} />
        <span className="text-sm text-ink-muted">
          {label(r.type)}{r.requisition ? ` · for ${r.requisition.rfNumber}` : ""} · {fmtDate(r.createdAt)}
        </span>
      </div>

      <ul className="mt-3 text-sm">
        {r.items.map((i) => <li key={i.id}>{i.item.name}: {fmtQty(i.qtyNeeded)}</li>)}
      </ul>

      {r.budgetCheckedAt && r.remainingBudget !== null && (
        <p className="mt-3 text-sm">Budget remaining when checked ({fmtDate(r.budgetCheckedAt)}): <strong>{fmtMoney(r.remainingBudget)}</strong></p>
      )}
      {r.status === "ON_HOLD" && r.decisionNote && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">On hold: {r.decisionNote}</p>
      )}

      {r.quotations.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-120 text-left text-sm">
            <thead className="border-b border-line text-ink-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Supplier</th>
                <th className="py-2 pr-4 text-right font-medium">Total</th>
                <th className="py-2 pr-4 font-medium">Quoted</th>
                <th className="py-2 pr-4 font-medium">Valid until</th>
                <th className="py-2 font-medium"><span className="sr-only">Select</span></th>
              </tr>
            </thead>
            <tbody>
              {r.quotations.map((q) => (
                <tr key={q.id} className="border-b border-line last:border-0">
                  <td className="py-2 pr-4">{q.supplier.name}</td>
                  <td className="py-2 pr-4 text-right">{fmtMoney(q.totalAmount)}</td>
                  <td className="py-2 pr-4">{fmtDate(q.quoteDate)}</td>
                  <td className="py-2 pr-4">{fmtDate(q.validUntil)}</td>
                  <td className="py-2 text-right">
                    {q.isSelected ? (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">Selected</span>
                    ) : (
                      isBuyer && r.status === "APPROVED" && (
                        <button disabled={busy} onClick={() => run(`/api/quotations/${q.id}/select`)} className="text-sm underline underline-offset-2">Select</button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>}

      <div className="mt-4 flex flex-wrap gap-3">
        {canCheck && <button disabled={busy} onClick={() => run(`${base}/check-budget`)} className={btnPrimary}>{r.budgetCheckedAt ? "Re-check budget" : "Check budget"}</button>}
        {canDecide && <button disabled={busy} onClick={() => run(`${base}/decide`, { decision: "APPROVE" })} className={btnPrimary}>Approve</button>}
        {canDecide && <button disabled={busy} onClick={() => setPanel(panel === "hold" ? null : "hold")} className={btnSecondary}>Hold…</button>}
        {isBuyer && r.status === "ON_HOLD" && <button disabled={busy} onClick={() => setPanel(panel === "reopen" ? null : "reopen")} className={btnSecondary}>Reopen…</button>}
        {isBuyer && r.status === "APPROVED" && <button disabled={busy} onClick={() => setPanel(panel === "quote" ? null : "quote")} className={btnSecondary}>Add quotation…</button>}
        {isBuyer && r.status === "APPROVED" && selected && (
          <button disabled={busy} onClick={() => run(`${base}/create-po`, undefined, `Create a purchase order from ${selected.supplier.name}'s quotation?`)} className={btnPrimary}>Create purchase order</button>
        )}
        {(r.status === "ORDERED" || r.status === "CLOSED") && <Link href="/purchasing/purchase-orders" className={btnSecondary}>View purchase orders</Link>}
      </div>

      {panel === "hold" && <HoldForm busy={busy} onSubmit={(note) => run(`${base}/decide`, { decision: "HOLD", note })} />}
      {panel === "reopen" && <ReopenForm r={r} busy={busy} onSubmit={(q) => run(`${base}/reopen`, { newQuantities: q })} />}
      {panel === "quote" && <QuoteForm r={r} suppliers={suppliers} busy={busy} onSubmit={(b) => run(`${base}/add-quotation`, b)} />}
    </section>
  );
}

function HoldForm({ busy, onSubmit }: { busy: boolean; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(note); }} className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
      <input aria-label="Note" required maxLength={255} placeholder="Why is it on hold?" value={note} onChange={(e) => setNote(e.target.value)} className={input} />
      <button type="submit" disabled={busy || !note.trim()} className={`${btnDanger} self-start`}>Put on hold</button>
    </form>
  );
}

function ReopenForm({ r, busy, onSubmit }: { r: Repf; busy: boolean; onSubmit: (q: { itemId: number; qty: number }[]) => void }) {
  const [qty, setQty] = useState<Record<number, string>>(Object.fromEntries(r.items.map((i) => [i.itemId, String(Number(i.qtyNeeded))])));
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(r.items.map((i) => ({ itemId: i.itemId, qty: Number(qty[i.itemId]) }))); }}
      className="mt-4 flex flex-col gap-3 border-t border-line pt-4"
    >
      <p className="text-sm text-ink-muted">Change quantities if needed. The budget check and the president&apos;s decision start again.</p>
      {r.items.map((i) => (
        <label key={i.id} className="flex items-center gap-3 text-sm">
          <span className="min-w-0 flex-1 truncate">{i.item.name}</span>
          <input type="number" min="0.01" step="0.01" required value={qty[i.itemId]} onChange={(e) => setQty({ ...qty, [i.itemId]: e.target.value })} className={`${input} w-28`} />
        </label>
      ))}
      <button type="submit" disabled={busy} className={`${btnPrimary} self-start`}>Reopen request</button>
    </form>
  );
}

function QuoteForm({
  r, suppliers, busy, onSubmit,
}: {
  r: Repf;
  suppliers: { id: number; name: string }[];
  busy: boolean;
  onSubmit: (body: unknown) => void;
}) {
  const [supplierId, setSupplierId] = useState("");
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState("");
  const [prices, setPrices] = useState<Record<number, string>>({});

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          supplierId: Number(supplierId),
          quoteDate,
          validUntil: validUntil || undefined,
          prices: r.items.map((i) => ({ itemId: i.itemId, unitPrice: Number(prices[i.itemId]) })),
        });
      }}
      className="mt-4 flex flex-col gap-3 border-t border-line pt-4"
    >
      <select aria-label="Supplier" required value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={input}>
        <option value="">Choose supplier…</option>
        {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Quote date<input type="date" required value={quoteDate} onChange={(e) => setQuoteDate(e.target.value)} className={`${input} mt-1`} /></label>
        <label className="text-sm font-medium">Valid until (optional)<input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={`${input} mt-1`} /></label>
      </div>
      {r.items.map((i) => (
        <label key={i.id} className="flex items-center gap-3 text-sm">
          <span className="min-w-0 flex-1 truncate">{i.item.name} × {fmtQty(i.qtyNeeded)}</span>
          <input
            type="number" inputMode="decimal" min="0" step="0.01" required placeholder="Unit price (₱)"
            value={prices[i.itemId] ?? ""} onChange={(e) => setPrices({ ...prices, [i.itemId]: e.target.value })} className={`${input} w-40`}
          />
        </label>
      ))}
      <button type="submit" disabled={busy} className={`${btnPrimary} self-start`}>Save quotation</button>
    </form>
  );
}
