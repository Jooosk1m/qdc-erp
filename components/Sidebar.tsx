"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, ChevronsUpDown, Sprout, X } from "lucide-react";
import { isActive, isChildActive, navSections, type NavItem } from "@/lib/nav";

// 44px minimum touch target (min-h-11) on every row: this is used with a finger.
const row =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[15px] font-medium touch-manipulation " +
  "outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-pick " +
  "focus-visible:ring-offset-2 focus-visible:ring-offset-shell";
const idle = "text-shell-ink/85 hover:bg-shell-raised active:bg-shell-line";
const current = "bg-pick text-shell";

const stores = [{ id: "main", name: "Main Store", place: "Batangas" }];

type SidebarProps = { onNavigate?: () => void; onClose?: () => void };

export default function Sidebar({ onNavigate, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-shell text-shell-ink">
      <header className="flex flex-col gap-3 px-4 pb-3 pt-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-pick text-shell">
            <Sprout className="size-5" strokeWidth={2} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-[15px] font-semibold leading-5">QDC Stations</span>
              <span className="rounded bg-shell-raised px-1.5 py-0.5 text-[11px] font-semibold text-shell-muted">
                ERP
              </span>
            </div>
            <p className="truncate text-xs text-shell-muted">Farm &amp; store operations</p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation"
              className="grid size-11 shrink-0 place-items-center rounded-lg text-shell-muted outline-none transition-colors duration-150 hover:bg-shell-raised active:bg-shell-line focus-visible:ring-2 focus-visible:ring-pick"
            >
              <X className="size-5" strokeWidth={1.75} aria-hidden />
            </button>
          )}
        </div>
        <StoreSwitcher />
      </header>

      <nav
        aria-label="Primary"
        className="flex-1 overflow-y-auto px-3 pb-6 [scrollbar-color:var(--color-shell-line)_transparent] scrollbar-width:thin"
      >
        {navSections.map((section) => (
          <div key={section.label} className="mt-5 first:mt-2">
            <p className="px-3 pb-2 text-xs font-semibold text-shell-muted">{section.label}</p>
            <ul className="flex flex-col gap-1">
              {section.items.map((item) => (
                <li key={item.href}>
                  {item.children ? (
                    <NavGroup item={item} pathname={pathname} onNavigate={onNavigate} />
                  ) : (
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive(pathname, item.href) ? "page" : undefined}
                      className={`${row} ${isActive(pathname, item.href) ? current : idle}`}
                    >
                      <item.icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

function NavGroup({
  item,
  pathname,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  onNavigate?: () => void;
}) {
  const panelId = useId();
  const inside = isActive(pathname, item.href);
  // null = follow the route (open while you are inside); a tap overrides it.
  const [manual, setManual] = useState<boolean | null>(null);
  const open = manual ?? inside;

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setManual(!open)}
        className={`${row} justify-between ${inside ? "bg-shell-raised text-white" : idle}`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <item.icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="truncate">{item.label}</span>
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-shell-muted transition-transform duration-200 ease-out motion-reduce:transition-none ${
            open ? "rotate-180" : ""
          }`}
          strokeWidth={2}
          aria-hidden
        />
      </button>

      <div
        id={panelId}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <ul className="flex min-h-0 flex-col gap-1 overflow-hidden pt-1">
          {item.children!.map((child) => {
            const active = isChildActive(pathname, item, child);
            return (
              <li key={child.href}>
                <Link
                  href={child.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`${row} pl-11 focus-visible:ring-inset ${active ? current : idle}`}
                >
                  <span className="truncate">{child.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

function StoreSwitcher() {
  const [open, setOpen] = useState(false);
  const [storeId, setStoreId] = useState(stores[0].id);
  const wrapRef = useRef<HTMLDivElement>(null);
  const store = stores.find((s) => s.id === storeId) ?? stores[0];

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full items-center gap-3 rounded-lg bg-shell-raised px-3 text-left outline-none transition-colors duration-150 hover:bg-shell-line active:bg-shell-line focus-visible:ring-2 focus-visible:ring-pick"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-5">{store.name}</span>
          <span className="block truncate text-xs text-shell-muted">{store.place}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-shell-muted" strokeWidth={2} aria-hidden />
      </button>

      {open && (
        <ul className="absolute inset-x-0 top-full z-10 mt-2 rounded-lg border border-shell-line bg-shell-raised p-1 shadow-[0_8px_24px_-6px_rgb(0_0_0/0.35)]">
          {stores.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  setStoreId(s.id);
                  setOpen(false);
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm outline-none transition-colors duration-150 hover:bg-shell-line focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pick"
              >
                <span className="min-w-0 flex-1 truncate">
                  {s.name} <span className="text-shell-muted">· {s.place}</span>
                </span>
                {s.id === storeId && <Check className="size-4 shrink-0" strokeWidth={2} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}