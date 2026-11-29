"use client";

import { useState } from "react";
import Link from "next/link";
import { api, useAction, useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, fmtQty, input } from "@/components/ui";

type Item = {
  id: number;
  sku: string;
  name: string;
  description: string | null;
  categoryId: number;
  unitId: number;
  reorderPoint: string;
  reorderQty: string;
  isActive: boolean;
  category: { name: string };
  unit: { name: string; abbreviation: string };
};
type Lookups = { categories: { id: number; name: string }[]; units: { id: number; name: string; abbreviation: string }[] };

export default function ItemsManager() {
  const items = useLoad<Item[]>("/api/items");
  const lookups = useLoad<Lookups>("/api/lookups");
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [delError, setDelError] = useState<string | null>(null);
  const { busy, error, run } = useAction(items.reload);

  const rows = (items.data ?? []).filter((i) => showInactive || i.isActive);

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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Link href="/inventory" className="text-sm underline underline-offset-2">← Stock</Link>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="size-4" />
            Show inactive
          </label>
        </div>
        <button onClick={() => setEditing("new")} className={btnPrimary}>Add item</button>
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
      {items.loading && <p className="text-ink-muted">Loading…</p>}
      {items.data && rows.length === 0 && <p className="text-ink-muted">No items yet.</p>}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-208 text-left text-sm">
            <thead className="border-b border-line text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Unit</th>
                <th className="px-4 py-3 text-right font-medium">Reorder point</th>
                <th className="px-4 py-3 text-right font-medium">Reorder qty</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className={`border-b border-line last:border-0 ${i.isActive ? "" : "text-ink-muted"}`}>
                  <td className="px-4 py-3">{i.sku}</td>
                  <td className="px-4 py-3">
                    {i.name}
                    {!i.isActive && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700">Inactive</span>}
                  </td>
                  <td className="px-4 py-3">{i.category.name}</td>
                  <td className="px-4 py-3">{i.unit.abbreviation}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(i.reorderPoint)}</td>
                  <td className="px-4 py-3 text-right">{fmtQty(i.reorderQty)}</td>
                  <td className="space-x-3 px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => setEditing(i)} className="underline underline-offset-2">Edit</button>
                    <button disabled={busy} onClick={() => run(`/api/items/${i.id}/${i.isActive ? "deactivate" : "activate"}`)} className="underline underline-offset-2">
                      {i.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button onClick={() => remove(i)} className="text-red-700 underline underline-offset-2">Delete</button>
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

const NEW = "__new__";

function ItemForm({
  item, lookups, reloadLookups, onClose, onSaved,
}: {
  item: Item | null;
  lookups: Lookups;
  reloadLookups: () => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [sku, setSku] = useState(item?.sku ?? "");
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [categoryId, setCategoryId] = useState(item ? String(item.categoryId) : "");
  const [unitId, setUnitId] = useState(item ? String(item.unitId) : "");
  const [reorderPoint, setReorderPoint] = useState(item ? String(Number(item.reorderPoint)) : "0");
  const [reorderQty, setReorderQty] = useState(item ? String(Number(item.reorderQty)) : "0");
  const [newCat, setNewCat] = useState<string | null>(null);
  const [newUnit, setNewUnit] = useState<{ name: string; abbr: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function guard(fn: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  }

  const addCategory = () => guard(async () => {
    const c = await api<{ id: number }>("/api/categories", { method: "POST", body: { name: newCat } });
    reloadLookups();
    setCategoryId(String(c.id));
    setNewCat(null);
  });
  const addUnit = () => guard(async () => {
    const u = await api<{ id: number }>("/api/units", { method: "POST", body: { name: newUnit!.name, abbreviation: newUnit!.abbr } });
    reloadLookups();
    setUnitId(String(u.id));
    setNewUnit(null);
  });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void guard(async () => {
      const body = {
        sku, name, description: description.trim() || null,
        categoryId: Number(categoryId), unitId: Number(unitId),
        reorderPoint: Number(reorderPoint), reorderQty: Number(reorderQty),
      };
      if (item) await api(`/api/items/${item.id}`, { method: "PATCH", body });
      else await api("/api/items", { method: "POST", body });
      onSaved();
    });
  };

  return (
    <form onSubmit={save} className="flex max-w-2xl flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      <h2 className="text-lg font-semibold">{item ? `Edit ${item.name}` : "New item"}</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">SKU / code
          <input required maxLength={50} value={sku} onChange={(e) => setSku(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">Name
          <input required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} className={`${input} mt-1`} />
        </label>
      </div>

      <label className="text-sm font-medium">Description (optional)
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={`${input} mt-1 py-2`} />
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="text-sm font-medium">Category
            <select
              required={newCat === null} value={newCat === null ? categoryId : NEW}
              onChange={(e) => (e.target.value === NEW ? setNewCat("") : (setNewCat(null), setCategoryId(e.target.value)))}
              className={`${input} mt-1`}
            >
              <option value="">Choose…</option>
              {lookups.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value={NEW}>+ New category…</option>
            </select>
          </label>
          {newCat !== null && (
            <div className="mt-2 flex gap-2">
              <input aria-label="New category name" maxLength={100} placeholder="Category name" value={newCat} onChange={(e) => setNewCat(e.target.value)} className={input} />
              <button type="button" disabled={busy || !newCat.trim()} onClick={addCategory} className={btnSecondary}>Add</button>
            </div>
          )}
        </div>

        <div>
          <label className="text-sm font-medium">Unit
            <select
              required={newUnit === null} value={newUnit === null ? unitId : NEW}
              onChange={(e) => (e.target.value === NEW ? setNewUnit({ name: "", abbr: "" }) : (setNewUnit(null), setUnitId(e.target.value)))}
              className={`${input} mt-1`}
            >
              <option value="">Choose…</option>
              {lookups.units.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.abbreviation})</option>)}
              <option value={NEW}>+ New unit…</option>
            </select>
          </label>
          {newUnit !== null && (
            <div className="mt-2 flex gap-2">
              <input aria-label="New unit name" maxLength={50} placeholder="Name (e.g. Kilogram)" value={newUnit.name} onChange={(e) => setNewUnit({ ...newUnit, name: e.target.value })} className={input} />
              <input aria-label="New unit abbreviation" maxLength={10} placeholder="kg" value={newUnit.abbr} onChange={(e) => setNewUnit({ ...newUnit, abbr: e.target.value })} className={`${input} w-20`} />
              <button type="button" disabled={busy || !newUnit.name.trim() || !newUnit.abbr.trim()} onClick={addUnit} className={btnSecondary}>Add</button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Reorder point
          <input required type="number" inputMode="decimal" min="0" step="0.01" value={reorderPoint} onChange={(e) => setReorderPoint(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">Reorder quantity
          <input required type="number" inputMode="decimal" min="0" step="0.01" value={reorderQty} onChange={(e) => setReorderQty(e.target.value)} className={`${input} mt-1`} />
        </label>
      </div>
      <p className="-mt-2 text-xs text-ink-muted">When stock drops to the reorder point, a replenishment request for the reorder quantity is created.</p>

      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>{item ? "Save changes" : "Add item"}</button>
        <button type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
      </div>
    </form>
  );
}
