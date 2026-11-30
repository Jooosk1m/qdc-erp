"use client";

import { ListSkeleton, EmptyState } from "../purchasing/shared";
import { confirmChange } from "@/lib/feedback";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { api, useAction, useLoad } from "@/lib/client";
import { btnPrimary, ErrorNote, input } from "@/components/ui";
import PageHeader from "@/components/PageHeader";
import { roleLabel } from "@/lib/nav";
import type { RoleName } from "@/lib/api";
import ResetPasswordForm from "./ResetPasswordForm";
import UserForm from "./UserForm";
import UserTable from "./UserTable";
import type { UserOptions, UserRow } from "./types";

type Panel = { kind: "edit"; user: UserRow | null } | { kind: "password"; user: UserRow } | null;

export default function UsersManager({ currentUserId }: { currentUserId: number }) {
  const list = useLoad<UserRow[]>("/api/users");
  const options = useLoad<UserOptions>("/api/users/options");
  const [panel, setPanel] = useState<Panel>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const toggle = useAction(list.reload);

  const q = search.trim().toLowerCase();
  const rows = (list.data ?? []).filter(
    (u) =>
      (showInactive || u.isActive) &&
      (!roleFilter || u.role.name === roleFilter) &&
      (!q || u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)),
  );

  async function remove(u: UserRow) {
    if (!await confirmChange(`Delete the account of ${u.fullName}? This cannot be undone.`, "Delete account")) return;
    setDeleteError(null);
    try {
      await api(`/api/users/${u.id}`, { method: "DELETE" });
      list.reload();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete.");
    }
  }

  function deactivateOrActivate(u: UserRow) {
    const msg = u.isActive ? `Deactivate ${u.fullName}? They will no longer be able to sign in. Their history stays.` : undefined;
    void toggle.run(`/api/users/${u.id}/${u.isActive ? "deactivate" : "activate"}`, undefined, msg);
  }

  const error = list.error ?? options.error ?? toggle.error ?? deleteError;
  const done = (msg: string) => { setPanel(null); setNotice(msg); list.reload(); };

  return (
    <>
      <PageHeader title="Users" description="Manage employee accounts and what each person can do.">
        <button onClick={() => { setNotice(null); setPanel({ kind: "edit", user: null }); }} className={btnPrimary}>
          <UserPlus className="size-4" aria-hidden /> Add user
        </button>
      </PageHeader>

      {notice && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p>}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Search users" placeholder="Search name or email…" value={search} onChange={(e) => setSearch(e.target.value)} className={`${input} w-64`} />
        <select aria-label="Role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className={`${input} w-auto`}>
          <option value="">All roles</option>
          {options.data?.roles.map((r) => <option key={r.id} value={r.name}>{roleLabel[r.name as RoleName] ?? r.name}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="size-4" />
          Show inactive
        </label>
      </div>

      {panel && options.data && (
        <div className="mb-4">
          {panel.kind === "edit" ? (
            <UserForm
              key={panel.user?.id ?? "new"}
              user={panel.user}
              options={options.data}
              onClose={() => setPanel(null)}
              onSaved={() => done(panel.user ? "Changes saved." : "Account created. Give the employee their email and starting password.")}
            />
          ) : (
            <ResetPasswordForm key={panel.user.id} user={panel.user} onClose={() => setPanel(null)} onSaved={() => done(`Password changed for ${panel.user.fullName}.`)} />
          )}
        </div>
      )}

      {error && <div className="mb-4"><ErrorNote retry={list.error?list.reload:options.error?options.reload:undefined}>{error}</ErrorNote></div>}
      {list.loading && <ListSkeleton/>}
      {list.data && rows.length === 0 && <EmptyState>No users match. <button onClick={()=>{setSearch("");setRoleFilter("");setShowInactive(true);}} className="underline">Show all users</button></EmptyState>}

      {rows.length > 0 && (
        <UserTable
          rows={rows}
          currentUserId={currentUserId}
          busy={toggle.busy}
          onEdit={(u) => { setNotice(null); setPanel({ kind: "edit", user: u }); }}
          onResetPassword={(u) => { setNotice(null); setPanel({ kind: "password", user: u }); }}
          onToggleActive={deactivateOrActivate}
          onDelete={remove}
        />
      )}
    </>
  );
}
