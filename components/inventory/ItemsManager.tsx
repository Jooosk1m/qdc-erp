"use client";

import { confirmChange } from "@/lib/feedback";
import { useState } from "react";
import Records from "../Records";
import { ListSkeleton,EmptyState } from "../purchasing/shared";
import { Plus, Search } from "lucide-react";
import { api, useAction, useLoad } from "@/lib/client";
import { btnPrimary, ErrorNote, fmtQty, input } from "@/components/ui";
import ItemForm from "./ItemForm";
import type { Item, ItemLookups } from "./types";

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
    if (!await confirmChange(`Delete ${i.name}? This cannot be undone.`, "Delete item")) return;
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
        <button disabled={!lookups.data} onClick={() => setEditing("new")} className={btnPrimary}>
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

      {(items.error||lookups.error||error||delError) && <ErrorNote retry={items.error?items.reload:lookups.error?lookups.reload:undefined}>{items.error??lookups.error??error??delError}</ErrorNote>}
      {items.loading && <ListSkeleton/>}
      {items.data && !rows.length && <EmptyState>{term?"No items match your search.":"There are no items in this view."} <button onClick={()=>term?setQ(""):setEditing("new")} className="underline">{term?"Clear search":"Add item"}</button></EmptyState>}
      {rows.length>0 && <Records noun="item" rows={rows} columns={[
        {name:"Item",value:i=>i.name,render:i=><><strong>{i.name}</strong><small className="block text-ink-muted">{i.category.name}</small></>},
        {name:"SKU",value:i=>i.sku},{name:"Unit",value:i=>i.unit.abbreviation},
        {name:"Reorder at",value:i=>Number(i.reorderPoint),render:i=>fmtQty(i.reorderPoint)},
        {name:"Reorder quantity",value:i=>Number(i.reorderQty),render:i=>fmtQty(i.reorderQty)},
        {name:"Status",value:i=>i.isActive?"Active":"Inactive"},
      ]} actions={i=>[{label:"Edit item",disabled:!lookups.data,perform:()=>setEditing(i)},
        {label:i.isActive?"Deactivate":"Activate",disabled:busy,perform:()=>void run(`/api/items/${i.id}/${i.isActive?"deactivate":"activate"}`)},
        {label:"Delete item",danger:true,perform:()=>void remove(i)}]}/>}
    </div>
  );
}
