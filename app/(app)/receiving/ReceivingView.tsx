"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, fmtDate, fmtQty, input, StatusBadge } from "@/components/ui";

type PoItem = { id: number; itemId: number; qtyOrdered: string; qtyReceived: string; item: { name: string } };
type Po = {
  id: number;
  poNumber: string;
  status: string;
  expectedDate: string | null;
  supplier: { name: string };
  items: PoItem[];
};
type Lookups = { locations: { id: number; name: string }[] };

const outstanding = (i: PoItem) => Math.max(0, Number(i.qtyOrdered) - Number(i.qtyReceived));
const TYPES = [
  ["DAMAGED", "Damaged"],
  ["WRONG_ITEM", "Wrong item"],
  ["SHORT_DELIVERY", "Short delivery"],
  ["OTHER", "Other"],
] as const;

export default function ReceivingView() {
  const poParam = Number(useSearchParams().get("po")) || null;
  const list = useLoad<Po[]>("/api/purchase-orders");
  const lookups = useLoad<Lookups>("/api/lookups");
  const [done, setDone] = useState<string | null>(null);

  const open = (list.data ?? []).filter((p) => p.status === "SENT" || p.status === "PARTIALLY_RECEIVED");
  const po = poParam ? open.find((p) => p.id === poParam) : undefined;

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {done && (
        <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
          Receiving report {done} saved. Accepted items are now in stock.
        </p>
      )}
      {(list.error || lookups.error) && <ErrorNote>{list.error ?? lookups.error}</ErrorNote>}
      {list.loading && <p className="text-ink-muted">Loading…</p>}

      {po && lookups.data ? (
        <ReceiveForm
          key={po.id}
          po={po}
          locations={lookups.data.locations}
          onSaved={(rr) => { setDone(rr); list.reload(); }}
        />
      ) : (
        <>
          {poParam && list.data && <ErrorNote>That purchase order is not open for receiving.</ErrorNote>}
          {list.data && open.length === 0 && <p className="text-ink-muted">No purchase orders are waiting for delivery.</p>}
          {open.map((p) => (
            <section key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">{p.poNumber}</span>
                  <StatusBadge status={p.status} />
                </div>
                <p className="text-sm text-ink-muted">
                  {p.supplier.name} · expected {fmtDate(p.expectedDate)} · {p.items.filter((i) => outstanding(i) > 0).length} item(s) outstanding
                </p>
              </div>
              <Link href={`/receiving?po=${p.id}`} className={btnPrimary}>Receive</Link>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

type LineState = { delivered: string; accepted: string; type: string; description: string };

function ReceiveForm({ po, locations, onSaved }: { po: Po; locations: { id: number; name: string }[]; onSaved: (rr: string) => void }) {
  const [locationId, setLocationId] = useState("");
  const [dr, setDr] = useState("");
  const [lines, setLines] = useState<Record<number, LineState>>(
    Object.fromEntries(po.items.map((i) => [i.id, { delivered: String(outstanding(i)), accepted: String(outstanding(i)), type: "", description: "" }])),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const patch = (id: number, p: Partial<LineState>) => setLines((ls) => ({ ...ls, [id]: { ...ls[id], ...p } }));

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
      onSaved(rr.rrNumber);
      window.history.replaceState(null, "", "/receiving"); // back to the list, without a reload
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold">{po.poNumber}</h2>
        <StatusBadge status={po.status} />
        <span className="text-sm text-ink-muted">{po.supplier.name}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Store at
          <select required value={locationId} onChange={(e) => setLocationId(e.target.value)} className={`${input} mt-1`}>
            <option value="">Choose location…</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">Supplier delivery receipt no. (optional)
          <input maxLength={50} value={dr} onChange={(e) => setDr(e.target.value)} className={`${input} mt-1`} />
        </label>
      </div>

      <div className="flex flex-col gap-4">
        {po.items.map((i) => {
          const l = lines[i.id];
          const out = outstanding(i);
          const rejected = Number(l.delivered) - Number(l.accepted || 0);
          return (
            <fieldset key={i.id} disabled={out === 0} className="rounded-lg border border-line p-3 disabled:opacity-50">
              <legend className="px-1 text-sm font-medium">
                {i.item.name} <span className="font-normal text-ink-muted">· ordered {fmtQty(i.qtyOrdered)}, received {fmtQty(i.qtyReceived)}, outstanding {fmtQty(out)}</span>
              </legend>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">Delivered
                  <input type="number" inputMode="decimal" min="0" step="0.01" value={l.delivered} onChange={(e) => patch(i.id, { delivered: e.target.value, accepted: e.target.value })} className={`${input} mt-1`} />
                </label>
                <label className="text-sm">Accepted
                  <input type="number" inputMode="decimal" min="0" step="0.01" value={l.accepted} onChange={(e) => patch(i.id, { accepted: e.target.value })} className={`${input} mt-1`} />
                </label>
              </div>
              {rejected > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-sm">Why were {fmtQty(rejected)} rejected?
                    <select value={l.type} onChange={(e) => patch(i.id, { type: e.target.value })} className={`${input} mt-1`}>
                      <option value="">Choose…</option>
                      {TYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </select>
                  </label>
                  <label className="text-sm">Note (optional)
                    <input maxLength={255} value={l.description} onChange={(e) => patch(i.id, { description: e.target.value })} className={`${input} mt-1`} />
                  </label>
                </div>
              )}
            </fieldset>
          );
        })}
      </div>

      <p className="text-xs text-ink-muted">Only accepted quantities go into stock. Rejected items are logged as discrepancies. Set delivered to 0 to skip an item.</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>Save receiving report</button>
        <Link href="/receiving" className={btnSecondary}>Cancel</Link>
      </div>
    </form>
  );
}
