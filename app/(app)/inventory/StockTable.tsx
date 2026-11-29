"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, fmtQty, input } from "@/components/ui";

type Row = {
  id: number;
  itemId: number;
  locationId: number;
  onHand: string;
  reserved: string;
  available: string;
  item: { name: string; reorderPoint: string; unit: { abbreviation: string } };
  location: { name: string };
};
type Lookups = {
  items: { id: number; name: string; unit: { abbreviation: string } }[];
  locations: { id: number; name: string }[];
};

export default function StockTable({ canAdjust }: { canAdjust: boolean }) {
  const low = useSearchParams().get("low") === "1";
  const [locationId, setLocationId] = useState("");
  const [panel, setPanel] = useState<{ itemId: string; locationId: string } | null>(null);

  const stock = useLoad<Row[]>("/api/stock");
  const lookups = useLoad<Lookups>("/api/lookups");

  const isLow = (r: Row) => Number(r.onHand) <= Number(r.item.reorderPoint);
  const rows = (stock.data ?? []).filter((r) => (!locationId || String(r.locationId) === locationId) && (!low || isLow(r)));

  const chip = (active: boolean) =>
    `inline-flex min-h-9 items-center rounded-full border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${
      active ? "border-shell bg-shell text-shell-ink" : "border-line bg-surface hover:bg-ground"
    }`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/inventory" className={chip(!low)}>All items</Link>
          <Link href="/inventory?low=1" className={chip(low)}>Low stock</Link>
          <select aria-label="Location" value={locationId} onChange={(e) => setLocationId(e.target.value)} className={`${input} w-auto`}>
            <option value="">All locations</option>
            {lookups.data?.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
        {canAdjust && (
          <div className="flex flex-wrap gap-3">
            <Link href="/inventory/items" className={btnSecondary}>Manage items</Link>
            <button onClick={() => setPanel({ itemId: "", locationId: "" })} className={btnPrimary}>Adjust stock</button>
          </div>
        )}
      </div>

      {panel && lookups.data && (
        <AdjustForm
          lookups={lookups.data}
          initial={panel}
          onClose={() => setPanel(null)}
          onSaved={() => { setPanel(null); stock.reload(); }}
        />
      )}

      {stock.error && <ErrorNote>{stock.error}</ErrorNote>}
      {stock.loading && <p className="text-ink-muted">Loading…</p>}
      {stock.data && rows.length === 0 && <p className="text-ink-muted">Nothing to show.</p>}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-176 text-left text-sm">
            <thead className="border-b border-line text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Item</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 text-right font-medium">On hand</th>
                <th className="px-4 py-3 text-right font-medium">Reserved</th>
                <th className="px-4 py-3 text-right font-medium">Available</th>
                <th className="px-4 py-3 text-right font-medium">Reorder point</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    {r.item.name}
                    {isLow(r) && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Low</span>}
                  </td>
                  <td className="px-4 py-3">{r.location.name}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(r.onHand)} {r.item.unit.abbreviation}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(r.reserved)}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(r.available)}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(r.item.reorderPoint)}</td>
                  <td className="px-4 py-3 text-right">
                    {canAdjust && (
                      <button onClick={() => setPanel({ itemId: String(r.itemId), locationId: String(r.locationId) })} className="text-sm underline underline-offset-2">
                        Adjust
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AdjustForm({
  lookups, initial, onClose, onSaved,
}: {
  lookups: Lookups;
  initial: { itemId: string; locationId: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  const [itemId, setItemId] = useState(initial.itemId);
  const [locationId, setLocationId] = useState(initial.locationId);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api("/api/stock/adjust", {
        method: "POST",
        body: { itemId: Number(itemId), locationId: Number(locationId), delta: Number(delta), reason },
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not adjust.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex max-w-xl flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select aria-label="Item" required value={itemId} onChange={(e) => setItemId(e.target.value)} className={input}>
          <option value="">Choose item…</option>
          {lookups.items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit.abbreviation})</option>)}
        </select>
        <select aria-label="Location" required value={locationId} onChange={(e) => setLocationId(e.target.value)} className={input}>
          <option value="">Choose location…</option>
          {lookups.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </div>
      <input
        aria-label="Change in quantity" required type="number" inputMode="decimal" step="0.01"
        placeholder="Change (+ adds, − removes)" value={delta} onChange={(e) => setDelta(e.target.value)} className={input}
      />
      <input aria-label="Reason" required maxLength={255} placeholder="Reason (count, damage, loss…)" value={reason} onChange={(e) => setReason(e.target.value)} className={input} />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>Save adjustment</button>
        <button type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
      </div>
    </form>
  );
}
