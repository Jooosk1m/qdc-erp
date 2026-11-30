"use client";

import EntryForm from "../EntryForm";

import { useState } from "react";
import { api } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, input } from "@/components/ui";
import { roleLabel } from "@/lib/nav";
import type { RoleName } from "@/lib/api";
import PasswordField from "./PasswordField";
import { NEEDS_DEPARTMENT, type UserOptions, type UserRow } from "./types";

type Props = {
  user: UserRow | null; // null = new account
  options: UserOptions;
  onClose: () => void;
  onSaved: () => void;
};

export default function UserForm({ user, options, onClose, onSaved }: Props) {
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [roleId, setRoleId] = useState(user ? String(user.role.id) : "");
  const [departmentId, setDepartmentId] = useState(user?.department ? String(user.department.id) : "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const roleName = options.roles.find((r) => String(r.id) === roleId)?.name ?? "";
  const needsDept = NEEDS_DEPARTMENT.includes(roleName);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body = { fullName, email, roleId: Number(roleId), departmentId: departmentId ? Number(departmentId) : null };
      if (user) await api(`/api/users/${user.id}`, { method: "PATCH", body });
      else await api("/api/users", { method: "POST", body: { ...body, password } });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <EntryForm onSubmit={submit} className="flex max-w-2xl flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      <h2 className="text-lg font-semibold">{user ? `Edit ${user.fullName}` : "New employee account"}</h2>

      <div className="grid gap-4">
        <label className="text-sm font-medium">Full name (required)
          <input required autoFocus maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">Email (used to sign in) (required)
          <input required type="email" maxLength={150} autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} mt-1`} />
        </label>
      </div>

      <div className="grid gap-4">
        <label className="text-sm font-medium">Role (required)
          <select required value={roleId} onChange={(e) => setRoleId(e.target.value)} className={`${input} mt-1`}>
            <option value="">Choose role…</option>
            {options.roles.map((r) => <option key={r.id} value={r.id}>{roleLabel[r.name as RoleName] ?? r.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">Department{needsDept ? " (required)" : " (optional)"}
          <select required={needsDept} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className={`${input} mt-1`}>
            <option value="">{needsDept ? "Choose department…" : "None"}</option>
            {options.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
      </div>
      {needsDept && <p className="-mt-2 text-xs text-ink-muted">Requestors and department heads belong to one department. Heads approve only their own department&apos;s requisitions.</p>}

      {!user && <PasswordField label="Starting password" value={password} onChange={setPassword} />}

      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>{user ? "Save changes" : "Create account"}</button>
        <button data-discard type="button" onClick={onClose} className={btnSecondary}>Cancel</button>
      </div>
    </EntryForm>
  );
}
