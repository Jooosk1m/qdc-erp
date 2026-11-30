"use client";

import { notify } from "@/lib/feedback";
import EntryForm from "../EntryForm";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Send, Trash2 } from "lucide-react";
import { api, useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, input } from "@/components/ui";

type Lookups = {
  items: { id: number; name: string; unit: { abbreviation: string } }[];
  locations: { id: number; name: string }[];
};
type Line = { itemId: string; qty: string };
type Initial = { id: number; purpose: string; dateNeeded: string; locationName: string; lines: Line[] };
type Errors = { location?: string; purpose?: string; lines: Record<number, string> };

const isoIn = (days: number) => {
  const t = new Date();
  t.setDate(t.getDate() + days);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};
const prettyDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <header className="mb-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-ink-muted">{hint}</p>}
      </header>
      {children}
    </section>
  );
}

function Field({
  id, label, error, hint, children,
}: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
      {hint && !error && <p className="text-sm text-ink-muted">{hint}</p>}
      {error && <p id={`${id}-err`} className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function Form({ lookups, initial }: { lookups: Lookups; initial?: Initial }) {
  const router = useRouter();
  const uid = useId();
  const [step,setStep]=useState(0);
  const [locationId, setLocationId] = useState("");
  const [purpose, setPurpose] = useState(initial?.purpose ?? "");
  const [dateNeeded, setDateNeeded] = useState(initial?.dateNeeded ?? "");
  const [lines, setLines] = useState<Line[]>(initial?.lines ?? [{ itemId: "", qty: "" }]);
  const [errors, setErrors] = useState<Errors>({ lines: {} });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "submit" | "draft">(null);

  const taken = new Set(lines.map((l) => l.itemId).filter(Boolean));
  const itemCount = taken.size;
  const locationName = initial?.locationName ?? lookups.locations.find((l) => String(l.id) === locationId)?.name;

  const setLine = (i: number, patch: Partial<Line>) => {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
    setErrors((e) => ({ ...e, lines: { ...e.lines, [i]: "" } }));
  };

  function validate(): Errors | null {
    const e: Errors = { lines: {} };
    if (!initial && !locationId) e.location = "Choose a location.";
    if (!purpose.trim()) e.purpose = "Write the purpose.";
    const seen = new Set<string>();
    lines.forEach((l, i) => {
      if (!l.itemId) e.lines[i] = "Pick an item.";
      else if (seen.has(l.itemId)) e.lines[i] = "This item is already on another line.";
      else if (!(Number(l.qty) > 0)) e.lines[i] = "Enter a quantity above 0.";
      if (l.itemId) seen.add(l.itemId);
    });
    return e.location || e.purpose || Object.keys(e.lines).length ? e : null;
  }

  async function save(andSubmit: boolean) {
    setError(null);
    const bad = validate();
    setErrors(bad ?? { lines: {} });
    if (bad) {
      setStep(bad.location||bad.purpose?0:1);
      requestAnimationFrame(() =>
        (document.querySelector("[aria-invalid='true']") as HTMLElement | null)?.focus(),
      );
      return;
    }
    setBusy(andSubmit ? "submit" : "draft");
    try {
      const items = lines.map((l) => ({ itemId: Number(l.itemId), qty: Number(l.qty) }));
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
          notify("Draft saved. Submission failed. You can submit again from the requisition.");
        }
      }
      router.push(`/requisitions/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(null);
    }
  }

  function next() {
    const bad=validate();
    if(step===0 && (bad?.location||bad?.purpose)) {setErrors({...bad,lines:{}});requestAnimationFrame(()=>document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());return;}
    if(step===1 && bad) {setErrors(bad);requestAnimationFrame(()=>document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());return;}
    setErrors({lines:{}});setStep(s=>s+1);
  }
  const invalid = (msg?: string) => (msg ? { "aria-invalid": true } : {});

  return (
    <EntryForm
      onSubmit={(e) => { e.preventDefault(); if(step<2) next(); else void save(true); }}
      noValidate
      className="grid max-w-3xl gap-4"
    >
      <ol aria-label="Requisition steps" className="flex flex-wrap gap-4 border-b border-line pb-3">
        {["Request details","Supplies","Review"].map((name,i)=><li key={name} aria-current={step===i?"step":undefined} className={step===i?"font-semibold text-accent":"text-ink-muted"}>{i+1}. {name}</li>)}
      </ol>
      <div className="flex min-w-0 flex-col gap-6">
        {step===0 && <Card title="Request details" hint="Tell the storekeeper where this goes and why it is needed.">
          <div className="flex flex-col gap-4">
            <Field id={`${uid}-loc`} label="Location (required)" error={errors.location}>
              {initial ? (
                <p className="rounded-lg border border-line bg-ground px-3 py-2.5 text-sm">
                  {initial.locationName} <span className="text-ink-muted">· cannot be changed</span>
                </p>
              ) : (
                <select
                  id={`${uid}-loc`} value={locationId}
                  onChange={(e) => { setLocationId(e.target.value); setErrors((x) => ({ ...x, location: undefined })); }}
                  aria-describedby={errors.location ? `${uid}-loc-err` : undefined}
                  className={input} {...invalid(errors.location)}
                >
                  <option value="">Choose a location…</option>
                  {lookups.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              )}
            </Field>

            <Field id={`${uid}-purpose`} label="Purpose (required)" error={errors.purpose}>
              <textarea
                id={`${uid}-purpose`} value={purpose} rows={3} placeholder="What will these items be used for?"
                onChange={(e) => { setPurpose(e.target.value); setErrors((x) => ({ ...x, purpose: undefined })); }}
                aria-describedby={errors.purpose ? `${uid}-purpose-err` : undefined}
                className={`${input} py-2`} {...invalid(errors.purpose)}
              />
            </Field>

            <Field id={`${uid}-date`} label="Date needed" hint="Optional">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id={`${uid}-date`} type="date" value={dateNeeded}
                  onChange={(e) => setDateNeeded(e.target.value)} className={`${input} w-auto`}
                />
                {[["Tomorrow", 1], ["In a week", 7]].map(([label, d]) => (
                  <button
                    key={label} data-edits type="button" onClick={() => setDateNeeded(isoIn(Number(d)))}
                    className="h-11 rounded-full border border-line px-4 text-sm outline-none hover:bg-ground focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Field>
          </div>
        </Card>}

        {step===1 && <Card title="Items" hint="Add everything you need. Each item can appear once.">
          <ul className="flex flex-col gap-4">
            {lines.map((l, i) => {
              const unit = lookups.items.find((it) => String(it.id) === l.itemId)?.unit.abbreviation;
              const msg = errors.lines[i];
              return (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_9rem_auto]">
                  <select
                    aria-label={`Item ${i + 1}`} value={l.itemId}
                    onChange={(e) => setLine(i, { itemId: e.target.value })}
                    className={input} {...invalid(msg)}
                  >
                    <option value="">Choose item…</option>
                    {lookups.items.map((it) => (
                      <option key={it.id} value={it.id} disabled={taken.has(String(it.id)) && String(it.id) !== l.itemId}>
                        {it.name}
                      </option>
                    ))}
                  </select>

                  <button
                    data-edits type="button" aria-label={`Remove item ${i + 1}`} disabled={lines.length === 1}
                    onClick={() => { setLines((ls) => ls.filter((_, idx) => idx !== i)); setErrors((e) => ({ ...e, lines: {} })); }}
                    className="grid size-11 shrink-0 place-items-center rounded-lg text-ink-muted outline-none hover:bg-ground hover:text-red-600 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 sm:col-start-3 sm:row-start-1"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>

                  <div className="relative col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                    <input
                      aria-label={`Quantity ${i + 1}`} type="number" inputMode="decimal" min="0" step="0.01" placeholder="Qty"
                      value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })}
                      className={`${input} pr-14`} {...invalid(msg)}
                    />
                    {unit && (
                      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-muted">
                        {unit}
                      </span>
                    )}
                  </div>

                  {msg && <p className="col-span-full text-sm text-red-600">{msg}</p>}
                </li>
              );
            })}
          </ul>
          <button
            data-edits type="button" onClick={() => setLines((ls) => [...ls, { itemId: "", qty: "" }])}
            className={`${btnSecondary} mt-4`}
          >
            <Plus className="size-4" aria-hidden /> Add item
          </button>
        </Card>}
      </div>

      {step===2 && <section className="field-panel flex flex-col gap-4">
        <h2 className="text-base font-semibold">{initial ? `Editing requisition #${initial.id}` : "Summary"}</h2>
        <dl className="flex flex-col gap-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Location</dt>
            <dd className="text-right font-medium">{locationName ?? "Not chosen"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Needed by</dt>
            <dd className="text-right font-medium">{dateNeeded ? prettyDate(dateNeeded) : "No date"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Items</dt>
            <dd className="text-right font-medium">{itemCount}</dd>
          </div>
        </dl>

        <p className="whitespace-pre-wrap text-sm">{purpose}</p>
        <ul className="divide-y divide-line">{lines.map((line,i)=>{const item=lookups.items.find(it=>String(it.id)===line.itemId);return <li key={i} className="flex justify-between gap-3 py-2">{item?.name}<strong>{line.qty} {item?.unit.abbreviation}</strong></li>;})}</ul>
      </section>}
        {error && <ErrorNote>{error}</ErrorNote>}

        <div className="form-actions">
          {step>0 && <button type="button" disabled={busy!==null} className={btnSecondary} onClick={()=>setStep(s=>s-1)}>Back</button>}
          <button type="submit" disabled={busy !== null} className={`${btnPrimary}`}>
            {step===2 && <Send className="size-4" aria-hidden />} {step<2?"Continue":busy === "submit" ? "Submitting…" : "Save and submit"}
          </button>
          {step>0 && <button type="button" disabled={busy !== null} onClick={() => void save(false)} className={`${btnSecondary}`}>
            {busy === "draft" ? "Saving…" : "Save as draft"}
          </button>}
          <Link
            href={initial ? `/requisitions/${initial.id}` : "/requisitions"}
            className="grid h-11 min-w-11 place-items-center rounded-lg text-sm text-ink-muted outline-none hover:text-current focus-visible:ring-2 focus-visible:ring-accent"
          >
            Cancel
          </Link>
        </div>

    </EntryForm>
  );
}

function FormSkeleton() {
  return (
    <div className="grid animate-pulse gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-busy="true">
      <div className="flex flex-col gap-6">
        <div className="h-72 rounded-2xl border border-line bg-surface" />
        <div className="h-52 rounded-2xl border border-line bg-surface" />
      </div>
      <div className="h-64 rounded-2xl border border-line bg-surface" />
    </div>
  );
}

export default function RequisitionForm() {
  const { data, error,reload } = useLoad<Lookups>("/api/lookups");
  if (error) return <ErrorNote retry={reload}>{error}</ErrorNote>;
  if (!data) return <FormSkeleton />;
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
  if (error) return <ErrorNote retry={()=>{rf.reload();lookups.reload();}}>{error}</ErrorNote>;
  if (!lookups.data || !rf.data) return <FormSkeleton />;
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