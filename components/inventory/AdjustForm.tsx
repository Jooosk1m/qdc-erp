"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, fmtQty, input } from "@/components/ui";
import Modal from "./Modal";
import type { StockLookups, StockRow } from "./types";

const REASONS = ["Count correction", "Damaged", "Lost", "Found"];

export default function AdjustForm({
  lookups, stock, initial, onClose, onSaved,
}: {
  lookups: StockLookups;
  stock: StockRow[];
  initial: { itemId: string; locationId: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  const [itemId, setItemId] = useState(initial.itemId);
  const [locationId, setLocationId] = useState(initial.locationId);
  const [mode, setMode] = useState<"add" | "remove">("add");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const unit = lookups.items.find((i) => String(i.id) === itemId)?.unit.abbreviation ?? "";
  const current = stock.find((r) => String(r.itemId) === itemId && String(r.locationId) === locationId);
  const amount = Number(qty) > 0 ? Number(qty) : 0;
  const delta = mode === "add" ? amount : -amount;
  const after = Number(current?.onHand ?? 0) + delta;
  const showPreview = itemId && locationId && amount > 0;
  const negative = showPreview && after < 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api("/api/stock/adjust", {
        method: "POST",
        body: { itemId: Number(itemId), locationId: Number(locationId), delta, reason },
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not adjust.");
    } finally {
      setBusy(false);
    }
  }

  const label = "flex flex-col gap-1.5 text-sm font-medium";
  const seg = (on: boolean) =>
    `h-10 flex-1 rounded-lg text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent ${on ? "bg-surface shadow-sm" : "text-ink-muted"}`;

  return (
    <Modal title="Adjust stock" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className={label}>Item
            <select required value={itemId} onChange={(e) => setItemId(e.target.value)} className={input}>
              <option value="">Choose item…</option>
              {lookups.items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit.abbreviation})</option>)}
            </select>
          </label>
          <label className={label}>Location
            <select required value={locationId} onChange={(e) => setLocationId(e.target.value)} className={input}>
              <option value="">Choose location…</option>
              {lookups.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Action</span>
            <div className="flex rounded-xl bg-ground p-1" role="group" aria-label="Action">
              <button type="button" aria-pressed={mode === "add"} onClick={() => setMode("add")} className={seg(mode === "add")}>Add stock</button>
              <button type="button" aria-pressed={mode === "remove"} onClick={() => setMode("remove")} className={seg(mode === "remove")}>Remove stock</button>
            </div>
          </div>
          <label className={label}>Quantity
            <div className="relative">
              <input
                required type="number" inputMode="decimal" min="0" step="0.01" placeholder="0"
                value={qty} onChange={(e) => setQty(e.target.value)} className={`${input} pr-14`}
              />
              {unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-normal text-ink-muted">{unit}</span>}
            </div>
          </label>
        </div>

        {showPreview && (
          <p className={`rounded-lg px-3 py-2 text-sm ${negative ? "bg-red-50 text-red-800" : "bg-ground text-ink-muted"}`}>
            {negative
              ? `Not enough stock: only ${fmtQty(String(current?.onHand ?? 0))} ${unit} on hand.`
              : `On hand: ${fmtQty(String(current?.onHand ?? 0))} → ${fmtQty(String(after))} ${unit}`}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <label className={label}>Reason
            <input required maxLength={255} placeholder="Why is this changing?" value={reason} onChange={(e) => setReason(e.target.value)} className={input} />
          </label>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button
                key={r} type="button" onClick={() => setReason(r)}
                className="h-9 rounded-full border border-line px-3 text-sm outline-none hover:bg-ground focus-visible:ring-2 focus-visible:ring-accent"
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
          <button type="submit" disabled={busy || !!negative} className={btnPrimary}>{busy ? "Saving…" : "Save adjustment"}</button>
        </div>
      </form>
    </Modal>
  );
}