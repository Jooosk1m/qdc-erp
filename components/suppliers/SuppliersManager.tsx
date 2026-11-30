"use client";

import { ListSkeleton, EmptyState } from "../purchasing/shared";
import { confirmChange } from "@/lib/feedback";
import { useState } from "react";
import { api, useAction, useLoad } from "@/lib/client";
import { btnPrimary, ErrorNote, input } from "@/components/ui";
import SupplierForm from "./SupplierForm";
import SupplierTable from "./SupplierTable";
import type { Supplier } from "./types";

export default function SuppliersManager({ canManage }: { canManage: boolean }) {
  const list = useLoad<Supplier[]>("/api/suppliers");
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Supplier | "new" | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const toggle = useAction(list.reload);

  const q = search.trim().toLowerCase();
  const rows = (list.data ?? []).filter(
    (s) =>
      (showInactive || s.isActive) &&
      (!q || [s.name, s.contactPerson, s.phone, s.email].some((v) => v?.toLowerCase().includes(q))),
  );

  async function remove(s: Supplier) {
    if (!await confirmChange(`Delete ${s.name}? This cannot be undone.`, "Delete supplier")) return;
    setDeleteError(null);
    try {
      await api(`/api/suppliers/${s.id}`, { method: "DELETE" });
      list.reload();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete.");
    }
  }

  const error = list.error ?? toggle.error ?? deleteError;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <input
            type="search" aria-label="Search suppliers" placeholder="Search name, contact, phone…"
            value={search} onChange={(e) => setSearch(e.target.value)} className={`${input} w-64`}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="size-4" />
            Show inactive
          </label>
        </div>
        {canManage && <button onClick={() => setEditing("new")} className={btnPrimary}>Add supplier</button>}
      </div>

      {editing && canManage && (
        <SupplierForm
          key={editing === "new" ? "new" : editing.id}
          supplier={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); list.reload(); }}
        />
      )}

      {error && <ErrorNote retry={list.error?list.reload:undefined}>{error}</ErrorNote>}
      {list.loading && <ListSkeleton/>}
      {list.data && rows.length === 0 && (
        <EmptyState>No suppliers in this view. {list.data.length?<button className="underline" onClick={()=>{setSearch("");setShowInactive(true);}}>Show all suppliers</button>:canManage?<button onClick={()=>setEditing("new")} className="underline">Add supplier</button>:<button onClick={list.reload} className="underline">Refresh</button>}</EmptyState>
      )}

      {rows.length > 0 && (
        <SupplierTable
          rows={rows}
          canManage={canManage}
          busy={toggle.busy}
          onEdit={setEditing}
          onToggleActive={(s) => toggle.run(`/api/suppliers/${s.id}/${s.isActive ? "deactivate" : "activate"}`)}
          onDelete={remove}
        />
      )}
    </div>
  );
}
