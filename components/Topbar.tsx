"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import type { AuthUser } from "@/lib/api";
import { roleLabel } from "@/lib/nav";

export default function Topbar({ user, children }: { user: AuthUser; children: ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function signOut() {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      router.replace("/login");
      router.refresh();
    } catch {
      setError("Could not sign out. Please try again.");
      setBusy(false);
    }
  }

  return (
    <header className="shell-top sticky top-0 z-30 border-b border-line bg-surface">
      <div className="px-3 sm:px-7 flex min-h-14 items-center gap-1 sm:min-h-16 sm:gap-4">
        {children}
        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-4">
          <div className="min-w-0 text-right">
            <p className="truncate text-sm font-semibold">{user.fullName}</p>
            {user.fullName !== roleLabel[user.role] && <p className="text-xs text-ink-muted">{roleLabel[user.role]}</p>}
          </div>
          <button type="button" data-discard onClick={signOut} disabled={busy} aria-label="Sign out" title="Sign out"
            className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-ground">
            <LogOut size={17} aria-hidden />
          </button>
        </div>
      </div>
      {error && <p role="alert" className="px-3 pb-3 text-sm">{error}</p>}
    </header>
  );
}
