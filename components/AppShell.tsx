"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import { navFor } from "@/lib/nav";
import type { AuthUser } from "@/lib/api";

/**
 * Structure, not decoration:
 *  - lg and up (tablet landscape and desktop): fixed 16rem rail.
 *  - below lg (tablet portrait, phones): rail becomes an off-canvas drawer.
 */
export default function AppShell({ children, user }: { children: ReactNode; user: AuthUser }) {
  const sections = navFor(user.role);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);

  // Escape closes, background stops scrolling, focus moves in and back out.
  useEffect(() => {
    if (!drawerOpen) return;
    const menuButton = menuRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      menuButton?.focus();
    };
  }, [drawerOpen]);

  const close = () => setDrawerOpen(false);

  return (
    <div className="min-h-dvh bg-ground text-ink">
      <a
        href="#main"
        className="sr-only rounded-lg bg-surface px-4 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
      >
        Skip to content
      </a>

      {/* Fixed rail, tablet landscape and up */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Sidebar user={user} sections={sections} />
      </aside>

      {/* Drawer, below lg */}
      <div
        aria-hidden={!drawerOpen}
        onClick={close}
        className={`fixed inset-0 z-40 bg-black/45 transition-opacity duration-200 ease-out motion-reduce:transition-none lg:hidden ${
          drawerOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        inert={!drawerOpen}
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] outline-none transition-transform duration-200 ease-out motion-reduce:transition-none lg:hidden ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Sidebar user={user} sections={sections} onNavigate={close} onClose={close} />
      </aside>

      <div className="lg:pl-64">
        <Topbar menuRef={menuRef} onMenuClick={() => setDrawerOpen(true)} />
        <main id="main" className="mx-auto w-full max-w-350 px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}