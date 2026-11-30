"use client";

import EntryForm from "../EntryForm";

import { useState } from "react";
import { api } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote } from "@/components/ui";
import PasswordField from "./PasswordField";
import type { UserRow } from "./types";

type Props = { user: UserRow; onClose: () => void; onSaved: () => void };

export default function ResetPasswordForm({ user, onClose, onSaved }: Props) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api(`/api/users/${user.id}/reset-password`, { method: "POST", body: { password } });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset the password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <EntryForm onSubmit={submit} className="flex max-w-2xl flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      <h2 className="text-lg font-semibold">Reset password for {user.fullName}</h2>
      <PasswordField label="New password" value={password} onChange={setPassword} />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>Set new password</button>
        <button data-discard type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
      </div>
    </EntryForm>
  );
}
