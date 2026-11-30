"use client";

import EntryForm from "../EntryForm";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { api, useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, fmtDate, fmtQty, input, StatusBadge } from "@/components/ui";
import { EmptyState, ListSkeleton } from "@/components/purchasing/shared";

type PoItem = { id: number; itemId: number; qtyOrdered: string; qtyReceived: string; item: { name: string } };
type Po = {
  id: number;
  poNumber: string;
  status: string;
  expectedDate: string | null;
  supplier: { name: string };
  items: PoItem[];
};
type Receipt = {
  number: string;
  order: string;
  supplier: string;
  deliveryReference: string;
  location: string;
  lines: { id: number; name: string; delivered: number; accepted: number; discrepancy?: string }[];
};
type Lookups = { locations: { id: number; name: string }[] };

const outstanding = (i: PoItem) => Math.max(0, Number(i.qtyOrdered) - Number(i.qtyReceived));
const TYPES = [
  ["DAMAGED", "Damaged"],
  ["WRONG_ITEM", "Wrong item"],
  ["SHORT_DELIVERY", "Short delivery"],
  ["OTHER", "Other"],
] as const;
const fieldLabel = "flex flex-col gap-1.5 text-sm font-medium";

export default function ReceivingView() {
  const poParam = Number(useSearchParams().get("po")) || null;
  const list = useLoad<Po[]>("/api/purchase-orders");
  const lookups = useLoad<Lookups>("/api/lookups");
  const [done, setDone] = useState<Receipt | null>(null);

  const open = (list.data ?? []).filter((p) => p.status === "SENT" || p.status === "PARTIALLY_RECEIVED");
  const po = poParam ? open.find((p) => p.id === poParam) : undefined;

  return (
    <div className="receiving-view flex w-full min-w-0 flex-col gap-5">
      {done && !poParam && <section className="delivery-receipt">
        <p role="status" className="flex items-start gap-3 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Receiving report <strong>{done.number}</strong> saved. Accepted items are now in stock.</span>
        </p>
        <button className={btnSecondary} onClick={()=>window.print()}>Print receiving report</button>
        <div className="hidden print:block">
          <h2>Receiving report {done.number}</h2>
          <p>{done.order} · {done.supplier} · {done.location}</p>
          {done.deliveryReference && <p>Delivery reference {done.deliveryReference}</p>}
          <table className="mt-4 w-full text-left">
            <thead><tr><th>Supply</th><th>Delivered</th><th>Accepted</th><th>Rejected</th></tr></thead>
            <tbody>{done.lines.map(line=><tr key={line.id}><td>{line.name}</td><td>{fmtQty(line.delivered)}</td><td>{fmtQty(line.accepted)}</td><td>{fmtQty(line.delivered-line.accepted)} {line.discrepancy}</td></tr>)}</tbody>
          </table>
        </div>
      </section>}
      {(list.error || lookups.error) && <ErrorNote retry={list.error?list.reload:lookups.reload}>{list.error ?? lookups.error}</ErrorNote>}
      {list.loading && <ListSkeleton />}

      {po && lookups.data ? (
        <ReceiveForm
          key={po.id}
          po={po}
          locations={lookups.data.locations}
          onSaved={(rr) => { setDone(rr); list.reload(); }}
        />
      ) : (
        <>
          {poParam && !po && list.data && <ErrorNote>That purchase order is not open for receiving.</ErrorNote>}
          {list.data && open.length === 0 && <EmptyState>No purchase orders are waiting for delivery. <Link href="/purchasing/purchase-orders" className="underline">View purchase orders</Link></EmptyState>}
          {open.map((p) => {
            const ordered = p.items.reduce((s, i) => s + Number(i.qtyOrdered), 0);
            const received = p.items.reduce((s, i) => s + Number(i.qtyReceived), 0);
            const pct = ordered > 0 ? Math.min(100, Math.round((received / ordered) * 100)) : 0;
            const left = p.items.filter((i) => outstanding(i) > 0).length;
            return (
              <section key={p.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-base font-semibold">{p.poNumber}</h2>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-0.5 text-sm text-ink-muted">
                    {p.supplier.name} · expected {fmtDate(p.expectedDate)} · {left} item{left === 1 ? "" : "s"} outstanding
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ground" role="progressbar" aria-label="Received" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full bg-green-600" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-xs tabular-nums text-ink-muted">{pct}% received</span>
                  </div>
                </div>
                <Link href={`/receiving?po=${p.id}`} className={btnPrimary}>Receive delivery</Link>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}

type LineState = { delivered: string; accepted: string; type: string; description: string };

function ReceiveForm({ po, locations, onSaved }: { po: Po; locations: { id: number; name: string }[]; onSaved: (rr: Receipt) => void }) {
  const [locationId, setLocationId] = useState("");
  const [dr, setDr] = useState("");
  const [lines, setLines] = useState<Record<number, LineState>>(
    Object.fromEntries(po.items.map((i) => [i.id, { delivered: String(outstanding(i)), accepted: String(outstanding(i)), type: "", description: "" }])),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const patch = (id: number, p: Partial<LineState>) => setLines((ls) => ({ ...ls, [id]: { ...ls[id], ...p } }));

  const totals = po.items.reduce(
    (t, i) => {
      const l = lines[i.id];
      const d = Number(l.delivered) || 0;
      const a = Number(l.accepted) || 0;
      if (d > 0) { t.lines += 1; t.accepted += a; t.rejected += Math.max(0, d - a); }
      return t;
    },
    { lines: 0, accepted: 0, rejected: 0 },
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (!locationId) throw new Error("Choose where the items are stored.");

      const payload = po.items
        .map((i) => ({ i, l: lines[i.id] }))
        .filter(({ l }) => Number(l.delivered) > 0)
        .map(({ i, l }) => {
          const delivered = Number(l.delivered);
          const accepted = Number(l.accepted || 0);
          const rejected = Number((delivered - accepted).toFixed(2));
          if (accepted < 0 || rejected < 0) throw new Error(`${i.item.name}: accepted cannot be more than delivered.`);
          if (accepted > outstanding(i)) throw new Error(`${i.item.name}: accepted is more than the outstanding ${fmtQty(outstanding(i))}.`);
          if (rejected > 0 && !l.type) throw new Error(`${i.item.name}: choose why ${fmtQty(rejected)} was rejected.`);
          return {
            poItemId: i.id,
            qtyDelivered: delivered,
            qtyAccepted: accepted,
            discrepancy: rejected > 0 ? { type: l.type, description: l.description.trim() || undefined } : undefined,
          };
        });
      if (payload.length === 0) throw new Error("Enter a delivered quantity for at least one item.");

      const rr = await api<{ rrNumber: string }>("/api/receiving", {
        method: "POST",
        body: { purchaseOrderId: po.id, locationId: Number(locationId), supplierDrNumber: dr.trim() || undefined, lines: payload },
      });
      onSaved({
        number: rr.rrNumber, order: po.poNumber, supplier: po.supplier.name, deliveryReference: dr,
        location: locations.find(l=>String(l.id)===locationId)?.name ?? "",
        lines: payload.map(line=>({
          id: line.poItemId, name: po.items.find(i=>i.id===line.poItemId)!.item.name,
          delivered: line.qtyDelivered, accepted: line.qtyAccepted,
          discrepancy: TYPES.find(([value])=>value===line.discrepancy?.type)?.[1],
        })),
      });
      window.history.replaceState(null, "", "/receiving"); // back to the list, without a reload
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <EntryForm onSubmit={submit} className="flex flex-col gap-5">
      <Link href="/receiving" className="inline-flex items-center gap-1.5 self-start text-sm text-ink-muted outline-none hover:text-current focus-visible:ring-2 focus-visible:ring-accent">
        <ArrowLeft className="size-4" aria-hidden /> All deliveries
      </Link>

      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <header className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">{po.poNumber}</h2>
          <StatusBadge status={po.status} />
          <span className="text-sm text-ink-muted">{po.supplier.name}</span>
        </header>
        <div className="grid gap-4">
          <label className={fieldLabel}>Store at (required)
            <select required value={locationId} onChange={(e) => setLocationId(e.target.value)} className={input}>
              <option value="">Choose location…</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
          <label className={fieldLabel}>Supplier receipt no. <span className="font-normal text-ink-muted">Optional</span>
            <input maxLength={50} value={dr} onChange={(e) => setDr(e.target.value)} className={input} />
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="text-base font-semibold">Items delivered</h2>
        <p className="mb-4 mt-0.5 text-sm text-ink-muted">Lower “Accepted” if something is damaged or wrong. Set “Delivered” to 0 to skip an item.</p>

        <div className="flex flex-col gap-4">
          {po.items.map((i) => {
            const l = lines[i.id];
            const out = outstanding(i);
            const delivered = Number(l.delivered) || 0;
            const rejected = Number((delivered - (Number(l.accepted) || 0)).toFixed(2));
            const state =
              out === 0 ? ["Complete", "bg-green-100 text-green-800"]
              : delivered === 0 ? ["Skipped", "bg-gray-100 text-gray-700"]
              : rejected > 0 ? [`${fmtQty(String(rejected))} rejected`, "bg-red-100 text-red-800"]
              : ["Full", "bg-green-100 text-green-800"];
            return (
              <fieldset key={i.id} disabled={out === 0} className="rounded-xl border border-line p-4 disabled:opacity-50">
                <legend className="sr-only">{i.item.name}</legend>
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{i.item.name}</p>
                    <p className="text-sm text-ink-muted tabular-nums">
                      Ordered {fmtQty(i.qtyOrdered)} · received {fmtQty(i.qtyReceived)} · outstanding {fmtQty(out)}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${state[1]}`}>{state[0]}</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className={fieldLabel}>Delivered
                    <input type="number" inputMode="decimal" min="0" step="0.01" value={l.delivered} onChange={(e) => patch(i.id, { delivered: e.target.value, accepted: e.target.value })} className={input} />
                  </label>
                  <label className={fieldLabel}>Accepted
                    <input type="number" inputMode="decimal" min="0" step="0.01" value={l.accepted} onChange={(e) => patch(i.id, { accepted: e.target.value })} className={input} />
                  </label>
                </div>

                {rejected > 0 && (
                  <div className="mt-3 grid grid-cols-1 gap-3 rounded-lg bg-red-50/60 p-3 sm:grid-cols-2">
                    <label className={fieldLabel}>Why were {fmtQty(String(rejected))} rejected?
                      <select value={l.type} onChange={(e) => patch(i.id, { type: e.target.value })} className={input}>
                        <option value="">Choose…</option>
                        {TYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                      </select>
                    </label>
                    <label className={fieldLabel}>Note <span className="font-normal text-ink-muted">Optional</span>
                      <input maxLength={255} value={l.description} onChange={(e) => patch(i.id, { description: e.target.value })} className={input} />
                    </label>
                  </div>
                )}
              </fieldset>
            );
          })}
        </div>
      </section>

      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-lg">
        <p className="text-sm tabular-nums">
          <strong>{totals.lines}</strong> item{totals.lines === 1 ? "" : "s"} ·{" "}
          <span className="text-green-700">{fmtQty(String(totals.accepted))} accepted</span>
          {totals.rejected > 0 && <span className="text-red-700"> · {fmtQty(String(totals.rejected))} rejected</span>}
        </p>
        <div className="flex gap-3">
          <Link href="/receiving" className={btnSecondary}>Cancel</Link>
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : "Save receiving report"}</button>
        </div>
      </div>
    </EntryForm>
  );
}
