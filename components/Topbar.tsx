"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, LogOut } from "lucide-react";
import type { AuthUser } from "@/lib/api";
import { roleLabel } from "@/lib/nav";

export default function Topbar({ user, children, sidebarCollapsed, toggleSidebar }: { user: AuthUser; children: ReactNode; sidebarCollapsed: boolean; toggleSidebar: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dateLabel,setDateLabel]=useState("");
  useEffect(()=>{
    const updateDate=()=>setDateLabel(new Intl.DateTimeFormat("en-PH",{weekday:"short",month:"short",day:"numeric",year:"numeric"}).format(new Date()));
    updateDate();
    const timer=window.setInterval(updateDate,60_000);
    return ()=>window.clearInterval(timer);
  },[]);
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
        <button type="button" onClick={toggleSidebar} className="shell-sidebar-toggle hidden size-10 shrink-0 place-items-center rounded-md lg:grid" aria-controls="primary-sidebar" aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed}>
          {sidebarCollapsed ? <ChevronRight size={18} aria-hidden/> : <ChevronLeft size={18} aria-hidden/>}
        </button>
        <Link href="/" aria-label="CADIACI dashboard" className="flex min-h-11 shrink-0 items-center gap-2 rounded-md px-1 hover:bg-ground">
          <Image src="/cadiaci_logo.png" alt="" width={38} height={38} className="size-9 object-contain" priority />
          <span className="hidden font-semibold tracking-tight text-ink sm:inline">CADIACI</span>
        </Link>
        {children}
        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-4">
          <div className="hidden items-center gap-2 border-r border-line pr-4 text-sm text-ink-muted md:flex" aria-label={dateLabel ? `Today, ${dateLabel}` : "Today"}>
            <CalendarDays size={16} aria-hidden/><time>{dateLabel || "Today"}</time>
          </div>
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
