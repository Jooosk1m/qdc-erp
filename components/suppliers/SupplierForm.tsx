"use client";

import EntryForm from "../EntryForm";

import { useState } from "react";
import { api } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, input } from "@/components/ui";
import type { Supplier } from "./types";

type Props = {
  supplier: Supplier | null; // null = new supplier
  onClose: () => void;
  onSaved: () => void;
};

export default function SupplierForm({ supplier, onClose, onSaved }: Props) {
  const [name, setName] = useState(supplier?.name ?? "");
  const [contactPerson, setContactPerson] = useState(supplier?.contactPerson ?? "");
  const [phone, setPhone] = useState(supplier?.phone ?? "");
  const [email, setEmail] = useState(supplier?.email ?? "");
  const [address, setAddress] = useState(supplier?.address ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body = { name, contactPerson, phone, email, address };
      if (supplier) await api(`/api/suppliers/${supplier.id}`, { method: "PATCH", body });
      else await api("/api/suppliers", { method: "POST", body });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <EntryForm onSubmit={submit} className="flex max-w-2xl flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      <h2 className="text-lg font-semibold">{supplier ? `Edit ${supplier.name}` : "New supplier"}</h2>

      <label className="text-sm font-medium">
        Supplier name (required)
        <input required maxLength={150} autoFocus value={name} onChange={(e) => setName(e.target.value)} className={`${input} mt-1`} />
      </label>

      <div className="grid gap-4">
        <label className="text-sm font-medium">
          Contact person (optional)
          <input maxLength={120} value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Phone (optional)
          <input type="tel" inputMode="tel" maxLength={40} placeholder="09xx xxx xxxx" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${input} mt-1`} />
        </label>
      </div>

      <label className="text-sm font-medium">
        Email (optional)
        <input type="email" maxLength={150} value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} mt-1`} />
      </label>

      <label className="text-sm font-medium">
        Address (optional)
        <textarea rows={2} maxLength={2000} value={address} onChange={(e) => setAddress(e.target.value)} className={`${input} mt-1 py-2`} />
      </label>

      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>{supplier ? "Save changes" : "Add supplier"}</button>
        <button data-discard type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
      </div>
    </EntryForm>
  );
}
