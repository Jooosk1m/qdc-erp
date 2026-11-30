"use client";

import EntryForm from "../EntryForm";

import { useState } from "react";
import { api } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, input } from "@/components/ui";
import Modal from "./Modal";
import type { Item, ItemLookups } from "./types";

const NEW = "__new__";
const label = "flex flex-col gap-1.5 text-sm font-medium";

export default function ItemForm({
  item, lookups, reloadLookups, onClose, onSaved,
}: {
  item: Item | null;
  lookups: ItemLookups;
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
    <Modal title={item ? `Edit ${item.name}` : "New item"} onClose={onClose}>
      <EntryForm onSubmit={save} className="flex flex-col gap-5">
        <div className="grid gap-4">
          <label className={label}>SKU / code (required)
            <input required maxLength={50} value={sku} onChange={(e) => setSku(e.target.value)} className={input} />
          </label>
          <label className={label}>Name (required)
            <input required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} className={input} />
          </label>
        </div>

        <label className={label}>Description <span className="font-normal text-ink-muted">Optional</span>
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={`${input} py-2`} />
        </label>

        <div className="grid gap-4">
          <div>
            <label className={label}>Category (required)
              <select
                required={newCat === null} value={newCat === null ? categoryId : NEW}
                onChange={(e) => (e.target.value === NEW ? setNewCat("") : (setNewCat(null), setCategoryId(e.target.value)))}
                className={input}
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
            <label className={label}>Unit (required)
              <select
                required={newUnit === null} value={newUnit === null ? unitId : NEW}
                onChange={(e) => (e.target.value === NEW ? setNewUnit({ name: "", abbr: "" }) : (setNewUnit(null), setUnitId(e.target.value)))}
                className={input}
              >
                <option value="">Choose…</option>
                {lookups.units.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.abbreviation})</option>)}
                <option value={NEW}>+ New unit…</option>
              </select>
            </label>
            {newUnit !== null && (
              <div className="mt-2 flex gap-2">
                <input aria-label="New unit name" maxLength={50} placeholder="Kilogram" value={newUnit.name} onChange={(e) => setNewUnit({ ...newUnit, name: e.target.value })} className={input} />
                <input aria-label="New unit abbreviation" maxLength={10} placeholder="kg" value={newUnit.abbr} onChange={(e) => setNewUnit({ ...newUnit, abbr: e.target.value })} className={`${input} w-20`} />
                <button type="button" disabled={busy || !newUnit.name.trim() || !newUnit.abbr.trim()} onClick={addUnit} className={btnSecondary}>Add</button>
              </div>
            )}
          </div>
        </div>

        <fieldset className="rounded-xl bg-ground p-4">
          <legend className="px-1 text-sm font-medium">Reordering</legend>
          <div className="grid gap-4">
            <label className={label}>Reorder point (required)
              <input required type="number" inputMode="decimal" min="0" step="0.01" value={reorderPoint} onChange={(e) => setReorderPoint(e.target.value)} className={input} />
            </label>
            <label className={label}>Reorder quantity (required)
              <input required type="number" inputMode="decimal" min="0" step="0.01" value={reorderQty} onChange={(e) => setReorderQty(e.target.value)} className={input} />
            </label>
          </div>
          <p className="mt-3 text-sm text-ink-muted">When stock drops to the reorder point, a replenishment request for the reorder quantity is created.</p>
        </fieldset>

        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <button data-discard type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : item ? "Save changes" : "Add item"}</button>
        </div>
      </EntryForm>
    </Modal>
  );
}