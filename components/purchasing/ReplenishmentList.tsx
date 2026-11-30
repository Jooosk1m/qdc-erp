"use client";

import EntryForm from "../EntryForm";

import { useState } from "react";
import Link from "next/link";
import { useAction, useLoad } from "@/lib/client";
import { btnDanger, btnPrimary, btnSecondary, ErrorNote, fmtDate, fmtMoney, fmtQty, input, label, StatusBadge } from "@/components/ui";
import type { RoleName } from "@/lib/api";
import Modal from "@/components/inventory/Modal";
import PurchasingCard from "./PurchasingCard";
import Records from "../Records";
import { EmptyState, StatusFilter, ListSkeleton } from "./shared";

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
const fieldLabel = "flex flex-col gap-1.5 text-sm font-medium";

export default function ReplenishmentList({ role }: { role: RoleName }) {
  const [filter, setFilter] = useState("");
  const list = useLoad<Repf[]>("/api/replenishment");
  const lookups = useLoad<Suppliers>("/api/lookups");
  const all = list.data ?? [];
  const rows = all.filter((r) => !filter || r.status === filter);
  const counts: Record<string, number> = { "": all.length };
  all.forEach((r) => { counts[r.status] = (counts[r.status] ?? 0) + 1; });

  return (
    <div className="purchasing-list flex w-full min-w-0 flex-col gap-5">
      <StatusFilter filters={FILTERS} value={filter} onChange={setFilter} counts={counts} />
      {(list.error||lookups.error) && <ErrorNote retry={list.error?list.reload:lookups.reload}>{list.error??lookups.error}</ErrorNote>}
      {list.loading && <ListSkeleton />}
      {list.data && rows.length === 0 && <EmptyState>No replenishment requests in this view. {filter?<button onClick={()=>setFilter("")} className="underline">Clear status filter</button>:<Link href="/inventory?low=1" className="underline">Review low stock</Link>}</EmptyState>}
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
  const lowest = r.quotations.length > 1 ? Math.min(...r.quotations.map((q) => Number(q.totalAmount))) : null;
  const hasActions = canCheck || canDecide || isBuyer || r.status === "ORDERED" || r.status === "CLOSED";

  return (
    <PurchasingCard number={r.repfNumber} summary={
      <>
        <div>
          <h2 className="text-lg font-semibold">{r.repfNumber}</h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            {label(r.type)}{r.requisition ? ` · for ${r.requisition.rfNumber}` : ""} · {fmtDate(r.createdAt)}
          </p>
        </div>
        <StatusBadge status={r.status} />
      </>
    }>

      <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
        {r.items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 rounded-lg bg-ground px-3 py-2">
            <span className="min-w-0 truncate">{i.item.name}</span>
            <span className="font-medium tabular-nums">{fmtQty(i.qtyNeeded)}</span>
          </li>
        ))}
      </ul>

      {r.budgetCheckedAt && r.remainingBudget !== null && (
        <p className="mt-4 flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm">
          <span className="text-ink-muted">Budget remaining · checked {fmtDate(r.budgetCheckedAt)}</span>
          <strong className="text-base tabular-nums">{fmtMoney(r.remainingBudget)}</strong>
        </p>
      )}
      {r.status === "ON_HOLD" && r.decisionNote && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">On hold: {r.decisionNote}</p>
      )}

      {r.quotations.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold">Quotations</h3>
          <Records noun="quotation" rows={r.quotations} columns={[
            {name:"Supplier",value:q=>q.supplier.name},{name:"Total",value:q=>Number(q.totalAmount),render:q=><>{fmtMoney(q.totalAmount)}{lowest===Number(q.totalAmount) && " · Lowest"}</>},
            {name:"Quoted",value:q=>q.quoteDate,render:q=>fmtDate(q.quoteDate)},
            {name:"Valid until",value:q=>q.validUntil??"",render:q=>fmtDate(q.validUntil)},
            {name:"Selection",value:q=>q.isSelected?"Selected":"—",render:q=>q.isSelected?"Selected":isBuyer&&r.status==="APPROVED"?<button className="font-semibold text-accent underline" disabled={busy} onClick={()=>run(`/api/quotations/${q.id}/select`)}>Select</button>:"—"},
          ]}/>
        </div>
      )}

      {error && !panel && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}

      {hasActions && (
        <footer className="mt-5 flex flex-wrap gap-3 border-t border-line pt-4">
          {canCheck && <button disabled={busy} onClick={() => run(`${base}/check-budget`)} className={btnPrimary}>{r.budgetCheckedAt ? "Re-check budget" : "Check budget"}</button>}
          {canDecide && <button disabled={busy} onClick={() => run(`${base}/decide`, { decision: "APPROVE" })} className={btnPrimary}>Approve</button>}
          {canDecide && <button disabled={busy} onClick={() => setPanel("hold")} className={btnSecondary}>Hold…</button>}
          {isBuyer && r.status === "ON_HOLD" && <button disabled={busy} onClick={() => setPanel("reopen")} className={btnSecondary}>Reopen…</button>}
          {isBuyer && r.status === "APPROVED" && <button disabled={busy} onClick={() => setPanel("quote")} className={btnSecondary}>Add quotation…</button>}
          {isBuyer && r.status === "APPROVED" && selected && (
            <button disabled={busy} onClick={() => run(`${base}/create-po`)} className={btnPrimary}>Create purchase order</button>
          )}
          {(r.status === "ORDERED" || r.status === "CLOSED") && <Link href="/purchasing/purchase-orders" className={btnSecondary}>View purchase orders</Link>}
        </footer>
      )}

      {panel === "hold" && (
        <Modal title={`Hold ${r.repfNumber}`} onClose={() => setPanel(null)}>
          <HoldForm busy={busy} error={error} onClose={() => setPanel(null)} onSubmit={(note) => run(`${base}/decide`, { decision: "HOLD", note })} />
        </Modal>
      )}
      {panel === "reopen" && (
        <Modal title={`Reopen ${r.repfNumber}`} onClose={() => setPanel(null)}>
          <ReopenForm r={r} busy={busy} error={error} onClose={() => setPanel(null)} onSubmit={(q) => run(`${base}/reopen`, { newQuantities: q })} />
        </Modal>
      )}
      {panel === "quote" && (
        <Modal title="Add quotation" onClose={() => setPanel(null)}>
          <QuoteForm r={r} suppliers={suppliers} busy={busy} error={error} onClose={() => setPanel(null)} onSubmit={(b) => run(`${base}/add-quotation`, b)} />
        </Modal>
      )}
    </PurchasingCard>
  );
}

function Actions({ busy, onClose, children }: { busy: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
      <button data-discard type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
      {children}
      {busy && <span className="sr-only" role="status">Saving</span>}
    </div>
  );
}

function HoldForm({ busy, error, onClose, onSubmit }: { busy: boolean; error: string | null; onClose: () => void; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <EntryForm onSubmit={(e) => { e.preventDefault(); onSubmit(note); }} className="flex flex-col gap-4">
      <label className={fieldLabel}>Reason (required)
        <input required maxLength={255} placeholder="Why is it on hold?" value={note} onChange={(e) => setNote(e.target.value)} className={input} />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Actions busy={busy} onClose={onClose}>
        <button type="submit" disabled={busy || !note.trim()} className={btnDanger}>{busy ? "Saving…" : "Put on hold"}</button>
      </Actions>
    </EntryForm>
  );
}

function ReopenForm({ r, busy, error, onClose, onSubmit }: { r: Repf; busy: boolean; error: string | null; onClose: () => void; onSubmit: (q: { itemId: number; qty: number }[]) => void }) {
  const [qty, setQty] = useState<Record<number, string>>(Object.fromEntries(r.items.map((i) => [i.itemId, String(Number(i.qtyNeeded))])));
  return (
    <EntryForm
      onSubmit={(e) => { e.preventDefault(); onSubmit(r.items.map((i) => ({ itemId: i.itemId, qty: Number(qty[i.itemId]) }))); }}
      className="flex flex-col gap-4"
    >
      <p className="rounded-lg bg-ground px-3 py-2 text-sm text-ink-muted">Change quantities if needed. The budget check and the president&apos;s decision start again.</p>
      {r.items.map((i) => (
        <label key={i.id} className="flex items-center gap-3 text-sm">
          <span className="min-w-0 flex-1 truncate font-medium">{i.item.name}</span>
          <input type="number" inputMode="decimal" min="0.01" step="0.01" required value={qty[i.itemId]} onChange={(e) => setQty({ ...qty, [i.itemId]: e.target.value })} className={`${input} w-28`} />
        </label>
      ))}
      {error && <ErrorNote>{error}</ErrorNote>}
      <Actions busy={busy} onClose={onClose}>
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : "Reopen request"}</button>
      </Actions>
    </EntryForm>
  );
}

function QuoteForm({
  r, suppliers, busy, error, onClose, onSubmit,
}: {
  r: Repf;
  suppliers: { id: number; name: string }[];
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (body: unknown) => void;
}) {
  const [supplierId, setSupplierId] = useState("");
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState("");
  const [prices, setPrices] = useState<Record<number, string>>({});
  const total = r.items.reduce((sum, i) => sum + Number(i.qtyNeeded) * (Number(prices[i.itemId]) || 0), 0);

  return (
    <EntryForm
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          supplierId: Number(supplierId),
          quoteDate,
          validUntil: validUntil || undefined,
          prices: r.items.map((i) => ({ itemId: i.itemId, unitPrice: Number(prices[i.itemId]) })),
        });
      }}
      className="flex flex-col gap-4"
    >
      <label className={fieldLabel}>Supplier (required)
        <select required value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={input}>
          <option value="">Choose supplier…</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <div className="grid gap-4">
        <label className={fieldLabel}>Quote date (required)
          <input type="date" required value={quoteDate} onChange={(e) => setQuoteDate(e.target.value)} className={input} />
        </label>
        <label className={fieldLabel}>Valid until <span className="font-normal text-ink-muted">Optional</span>
          <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={input} />
        </label>
      </div>

      <fieldset className="flex flex-col gap-3 rounded-xl bg-ground p-4">
        <legend className="px-1 text-sm font-medium">Unit prices</legend>
        {r.items.map((i) => (
          <label key={i.id} className="flex items-center gap-3 text-sm">
            <span className="min-w-0 flex-1 truncate">{i.item.name} <span className="text-ink-muted">× {fmtQty(i.qtyNeeded)}</span></span>
            <div className="relative w-36">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-muted">₱</span>
              <input
                type="number" inputMode="decimal" min="0" step="0.01" required placeholder="0.00"
                value={prices[i.itemId] ?? ""} onChange={(e) => setPrices({ ...prices, [i.itemId]: e.target.value })}
                className={`${input} pl-7`}
              />
            </div>
          </label>
        ))}
        <p className="flex justify-between border-t border-line pt-3 text-sm">
          <span className="text-ink-muted">Quotation total</span>
          <strong className="tabular-nums">{fmtMoney(String(total))}</strong>
        </p>
      </fieldset>

      {error && <ErrorNote>{error}</ErrorNote>}
      <Actions busy={busy} onClose={onClose}>
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : "Save quotation"}</button>
      </Actions>
    </EntryForm>
  );
}