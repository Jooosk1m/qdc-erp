"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { api, useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, input } from "@/components/ui";

type Lookups = {
  items: { id: number; name: string; unit: { abbreviation: string } }[];
  locations: { id: number; name: string }[];
};
type Line = { itemId: string; qty: string };
type Initial = { id: number; purpose: string; dateNeeded: string; locationName: string; lines: Line[] };

function Form({ lookups, initial }: { lookups: Lookups; initial?: Initial }) {
  const router = useRouter();
  const [locationId, setLocationId] = useState("");
  const [purpose, setPurpose] = useState(initial?.purpose ?? "");
  const [dateNeeded, setDateNeeded] = useState(initial?.dateNeeded ?? "");
  const [lines, setLines] = useState<Line[]>(initial?.lines ?? [{ itemId: "", qty: "" }]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  async function save(andSubmit: boolean) {
    setError(null);
    setBusy(true);
    try {
      if (!initial && !locationId) throw new Error("Choose a location.");
      if (!purpose.trim()) throw new Error("Write the purpose.");
      const items = lines.map((l) => ({ itemId: Number(l.itemId), qty: Number(l.qty) }));
      if (items.some((i) => !i.itemId || !(i.qty > 0))) throw new Error("Pick an item and a quantity above 0 on every line.");
      if (new Set(items.map((i) => i.itemId)).size !== items.length) throw new Error("Each item can appear only once.");

      let id = initial?.id;
      if (id) {
        await api(`/api/requisitions/${id}`, { method: "PATCH", body: { purpose, dateNeeded: dateNeeded || null, items } });
      } else {
        const r = await api<{ id: number }>("/api/requisitions", {
          method: "POST",
          body: { locationId: Number(locationId), purpose, dateNeeded: dateNeeded || undefined, items },
        });
        id = r.id;
      }
      if (andSubmit) {
        try {
          await api(`/api/requisitions/${id}/submit`, { method: "POST" });
        } catch {
          // saved as a draft; the detail page lets the user submit again
        }
      }
      router.push(`/requisitions/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void save(true); }}
      className="flex max-w-2xl flex-col gap-4 rounded-xl border border-line bg-surface p-5"
    >
      <label className="block text-sm font-medium">
        Location
        {initial ? (
          <p className="mt-1 font-normal text-ink-muted">{initial.locationName} (cannot be changed)</p>
        ) : (
          <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className={`${input} mt-1`}>
            <option value="">Choose…</option>
            {lookups.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
      </label>

      <label className="block text-sm font-medium">
        Purpose
        <textarea value={purpose} onChange={(e) => setPurpose(e.target.value)} rows={3} className={`${input} mt-1 py-2`} />
      </label>

      <label className="block text-sm font-medium">
        Date needed (optional)
        <input type="date" value={dateNeeded} onChange={(e) => setDateNeeded(e.target.value)} className={`${input} mt-1`} />
      </label>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">Items</legend>
        {lines.map((l, i) => (
          <div key={i} className="flex items-center gap-2">
            <select aria-label={`Item ${i + 1}`} value={l.itemId} onChange={(e) => setLine(i, { itemId: e.target.value })} className={`${input} flex-1`}>
              <option value="">Choose item…</option>
              {lookups.items.map((it) => <option key={it.id} value={it.id}>{it.name} ({it.unit.abbreviation})</option>)}
            </select>
            <input
              aria-label={`Quantity ${i + 1}`} type="number" inputMode="decimal" min="0" step="0.01" placeholder="Qty"
              value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} className={`${input} w-24`}
            />
            <button
              type="button" aria-label={`Remove item ${i + 1}`} disabled={lines.length === 1}
              onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))}
              className="grid size-11 shrink-0 place-items-center rounded-lg text-ink-muted outline-none hover:bg-ground focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setLines((ls) => [...ls, { itemId: "", qty: "" }])} className={`${btnSecondary} self-start`}>
          <Plus className="size-4" aria-hidden /> Add item
        </button>
      </fieldset>

      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>Save and submit</button>
        <button type="button" disabled={busy} onClick={() => void save(false)} className={btnSecondary}>Save as draft</button>
        <Link href={initial ? `/requisitions/${initial.id}` : "/requisitions"} className={btnSecondary}>Cancel</Link>
      </div>
    </form>
  );
}

export default function RequisitionForm() {
  const { data, error } = useLoad<Lookups>("/api/lookups");
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <p className="text-ink-muted">Loading…</p>;
  return <Form lookups={data} />;
}

type Existing = {
  id: number;
  status: string;
  purpose: string;
  dateNeeded: string | null;
  location: { name: string };
  items: { itemId: number; qtyRequested: string }[];
};

export function EditRequisition({ id }: { id: number }) {
  const lookups = useLoad<Lookups>("/api/lookups");
  const rf = useLoad<Existing>(`/api/requisitions/${id}`);
  const error = lookups.error ?? rf.error;
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!lookups.data || !rf.data) return <p className="text-ink-muted">Loading…</p>;
  if (rf.data.status !== "DRAFT" && rf.data.status !== "RETURNED") {
    return <ErrorNote>Only a draft or returned requisition can be edited.</ErrorNote>;
  }
  return (
    <Form
      lookups={lookups.data}
      initial={{
        id,
        purpose: rf.data.purpose,
        dateNeeded: rf.data.dateNeeded?.slice(0, 10) ?? "",
        locationName: rf.data.location.name,
        lines: rf.data.items.map((i) => ({ itemId: String(i.itemId), qty: String(Number(i.qtyRequested)) })),
      }}
    />
  );
}
