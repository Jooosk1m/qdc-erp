"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Search } from "lucide-react";
import { api, useAction, useLoad } from "@/lib/client";
import { btnPrimary, ErrorNote, fmtQty, input } from "@/components/ui";
import ItemForm from "./ItemForm";
import type { Item, ItemLookups } from "./types";

const act = "h-9 rounded-lg px-3 text-sm outline-none hover:bg-ground focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50";

export default function ItemsManager() {
  const items = useLoad<Item[]>("/api/items");
  const lookups = useLoad<ItemLookups>("/api/lookups");
  const [showInactive, setShowInactive] = useState(false);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [delError, setDelError] = useState<string | null>(null);
  const { busy, error, run } = useAction(items.reload);

  const term = q.trim().toLowerCase();
  const rows = (items.data ?? []).filter(
    (i) => (showInactive || i.isActive) && (!term || i.name.toLowerCase().includes(term) || i.sku.toLowerCase().includes(term)),
  );

  async function remove(i: Item) {
    if (!window.confirm(`Delete ${i.name}? This cannot be undone.`)) return;
    setDelError(null);
    try {
      await api(`/api/items/${i.id}`, { method: "DELETE" });
      items.reload();
    } catch (e) {
      setDelError(e instanceof Error ? e.message : "Could not delete.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/inventory" className="inline-flex items-center gap-1.5 self-start text-sm text-ink-muted outline-none hover:text-current focus-visible:ring-2 focus-visible:ring-accent">
        <ArrowLeft className="size-4" aria-hidden /> Stock
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input aria-label="Search items" placeholder="Search name or SKU" value={q} onChange={(e) => setQ(e.target.value)} className={`${input} w-64 pl-9`} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="size-4" />
            Show inactive
          </label>
        </div>
        <button onClick={() => setEditing("new")} className={btnPrimary}>
          <Plus className="size-4" aria-hidden /> Add item
        </button>
      </div>

      {editing && lookups.data && (
        <ItemForm
          key={editing === "new" ? "new" : editing.id}
          item={editing === "new" ? null : editing}
          lookups={lookups.data}
          reloadLookups={lookups.reload}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); items.reload(); }}
        />
      )}

      {(items.error || error || delError) && <ErrorNote>{items.error ?? error ?? delError}</ErrorNote>}
      {items.loading && (
        <div className="flex animate-pulse flex-col gap-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-12 rounded-lg bg-surface" />)}
        </div>
      )}
      {items.data && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-ink-muted">
          {term ? "No items match your search." : "No items yet. Add your first one."}
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-208 text-left text-sm">
            <thead className="border-b border-line bg-ground/60 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Item</th>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Unit</th>
                <th className="px-4 py-3 text-right font-medium">Reorder at</th>
                <th className="px-4 py-3 text-right font-medium">Reorder qty</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((i) => (
                <tr key={i.id} className={`border-b border-line transition-colors last:border-0 hover:bg-ground/50 ${i.isActive ? "" : "text-ink-muted"}`}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{i.name}</p>
                    <p className="text-xs text-ink-muted">{i.category.name}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{i.sku}</td>
                  <td className="px-4 py-3">{i.unit.abbreviation}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(i.reorderPoint)}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(i.reorderQty)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${i.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"}`}>
                      {i.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => setEditing(i)} className={act}>Edit</button>
                    <button disabled={busy} onClick={() => run(`/api/items/${i.id}/${i.isActive ? "deactivate" : "activate"}`)} className={act}>
                      {i.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button onClick={() => remove(i)} className={`${act} text-red-700 hover:bg-red-50`}>Delete</button>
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