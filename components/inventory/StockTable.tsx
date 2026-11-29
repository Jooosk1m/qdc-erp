"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Settings2, Search, SlidersHorizontal } from "lucide-react";
import { useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, fmtQty, input } from "@/components/ui";
import AdjustForm from "./AdjustForm";
import type { StockLookups, StockRow } from "./types";

const isLow = (r: StockRow) => Number(r.onHand) <= Number(r.item.reorderPoint);

function Status({ r }: { r: StockRow }) {
  const [label, cls] =
    Number(r.onHand) <= 0 ? ["Out", "bg-red-100 text-red-800"]
    : isLow(r) ? ["Low", "bg-amber-100 text-amber-800"]
    : ["In stock", "bg-green-100 text-green-800"];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}

export default function StockTable({ canAdjust }: { canAdjust: boolean }) {
  const low = useSearchParams().get("low") === "1";
  const [locationId, setLocationId] = useState("");
  const [q, setQ] = useState("");
  const [panel, setPanel] = useState<{ itemId: string; locationId: string } | null>(null);

  const stock = useLoad<StockRow[]>("/api/stock");
  const lookups = useLoad<StockLookups>("/api/lookups");

  const all = stock.data ?? [];
  const lowCount = all.filter(isLow).length;
  const rows = all.filter(
    (r) =>
      (!locationId || String(r.locationId) === locationId) &&
      (!low || isLow(r)) &&
      r.item.name.toLowerCase().includes(q.trim().toLowerCase()),
  );

  const chip = (active: boolean) =>
    `inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${
      active ? "border-shell bg-shell text-shell-ink" : "border-line bg-surface hover:bg-ground"
    }`;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          ["Stock lines", all.length],
          ["Low or out", lowCount],
          ["Locations", new Set(all.map((r) => r.locationId)).size],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface px-5 py-4">
            <p className="text-sm text-ink-muted">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{stock.data ? value : "–"}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/inventory" className={chip(!low)}>All items</Link>
          <Link href="/inventory?low=1" className={chip(low)}>Low stock <span className="opacity-70">{lowCount}</span></Link>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input aria-label="Search items" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} className={`${input} w-52 pl-9`} />
          </div>
          <select aria-label="Location" value={locationId} onChange={(e) => setLocationId(e.target.value)} className={`${input} w-auto`}>
            <option value="">All locations</option>
            {lookups.data?.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
        {canAdjust && (
        <div className="flex flex-wrap gap-3">
            <button onClick={() => setPanel({ itemId: "", locationId: "" })} className={btnSecondary}>
            <SlidersHorizontal className="size-4" aria-hidden /> Adjust stock
            </button>
            <Link href="/inventory/items" className={btnPrimary}>
            <Settings2 className="size-4" aria-hidden /> Manage items
            </Link>
        </div>
        )}
      </div>

      {panel && lookups.data && (
        <AdjustForm
          lookups={lookups.data}
          stock={all}
          initial={panel}
          onClose={() => setPanel(null)}
          onSaved={() => { setPanel(null); stock.reload(); }}
        />
      )}

      {stock.error && <ErrorNote>{stock.error}</ErrorNote>}
      {stock.loading && (
        <div className="flex animate-pulse flex-col gap-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-12 rounded-lg bg-surface" />)}
        </div>
      )}
      {stock.data && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-ink-muted">
          {low ? "Nothing is low on stock right now." : "No stock matches your filters."}
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-176 text-left text-sm">
            <thead className="border-b border-line bg-ground/60 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Item</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 text-right font-medium">On hand</th>
                <th className="px-4 py-3 text-right font-medium">Reserved</th>
                <th className="px-4 py-3 text-right font-medium">Available</th>
                <th className="px-4 py-3 text-right font-medium">Reorder at</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line transition-colors last:border-0 hover:bg-ground/50">
                  <td className="px-4 py-3 font-medium">{r.item.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{r.location.name}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(r.onHand)} <span className="text-ink-muted">{r.item.unit.abbreviation}</span></td>
                  <td className="px-4 py-3 text-right">{fmtQty(r.reserved)}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(r.available)}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(r.item.reorderPoint)}</td>
                  <td className="px-4 py-3"><Status r={r} /></td>
                  <td className="px-4 py-3 text-right">
                    {canAdjust && (
                      <button
                        onClick={() => setPanel({ itemId: String(r.itemId), locationId: String(r.locationId) })}
                        className="h-9 rounded-lg border border-line px-3 text-sm outline-none hover:bg-ground focus-visible:ring-2 focus-visible:ring-accent"
                      >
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