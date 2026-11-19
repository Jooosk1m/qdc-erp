"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity, Boxes, ChevronDown, ClipboardList, Factory, Landmark,
  LayoutDashboard, Leaf, Settings, ShoppingCart, type LucideIcon,
} from "lucide-react";

type Item = { label: string; href: string; icon: LucideIcon; kbd?: string };

const workspace: Item[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Point of sale", href: "/pos", icon: ShoppingCart, kbd: "F2" },
];

const manageTop: Item[] = [
  { label: "Inventory", href: "/inventory", icon: Boxes },
  { label: "Production", href: "/production", icon: Factory },
  { label: "Farm", href: "/farm", icon: Leaf },
  { label: "Purchasing", href: "/purchasing", icon: ClipboardList },
];

const finance = {
  label: "Finance",
  base: "/finance",
  icon: Landmark,
  children: [
    { label: "Transactions", href: "/finance/transactions" },
    { label: "Expenses", href: "/finance/expenses" },
    { label: "Reports", href: "/finance/reports" },
  ],
};

const manageBottom: Item[] = [
  { label: "Sales & reports", href: "/reports", icon: Activity },
  { label: "Settings & users", href: "/settings", icon: Settings },
];

const ring = "outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--acc)";
const row = `flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm ${ring}`;

export default function Sidebar() {
  const pathname = usePathname();
  const [financeOpen, setFinanceOpen] = useState(pathname.startsWith(finance.base));

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  const financeActive = isActive(finance.base);
  const FinanceIcon = finance.icon;

  const renderLink = ({ label, href, icon: Icon, kbd }: Item) => {
    const active = isActive(href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`${row} ${
          active
            ? "bg-(--acc-soft) font-semibold text-(--acc)"
            : "text-(--ink-2) hover:bg-(--canvas)"
        }`}
      >
        <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
        <span className="flex-1">{label}</span>
        {kbd && (
          <kbd className="rounded-md border border-(--line) bg-white px-1.5 py-0.5 font-sans text-[11px] text-(--mute)">
            {kbd}
          </kbd>
        )}
      </Link>
    );
  };

  const renderFinance = () => (
    <div key="finance">
      <button
        type="button"
        onClick={() => setFinanceOpen((o) => !o)}
        aria-expanded={financeOpen}
        aria-controls="finance-submenu"
        className={`${row} hover:bg-(--canvas) ${
          financeActive ? "font-semibold text-(--acc)" : "text-(--ink-2)"
        }`}
      >
        <FinanceIcon className="h-4.5 w-4.5 shrink-0" aria-hidden />
        <span className="flex-1 text-left">{finance.label}</span>
        <ChevronDown
          className={`h-4 w-4 text-(--mute) transition-transform ${financeOpen ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {financeOpen && (
        <div
          id="finance-submenu"
          className="ml-6.75 mt-1 flex flex-col gap-0.5 border-l border-(--line) pl-4"
        >
          {finance.children.map((c) => {
            const active = isActive(c.href);
            return (
              <Link
                key={c.href}
                href={c.href}
                aria-current={active ? "page" : undefined}
                className={`block rounded-md py-1.5 text-sm ${ring} ${
                  active
                    ? "font-semibold text-(--acc)"
                    : "text-(--mute) hover:text-(--ink)"
                }`}
              >
                {c.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );

  const sectionTitle = (title: string) => (
    <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-(--mute)">
      {title}
    </p>
  );

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-5 overflow-y-auto border-r border-(--line) bg-white p-3 lg:flex">
      {/* brand */}
      <Link href="/" className={`flex items-center gap-3 rounded-lg px-1 pt-1 ${ring}`}>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-(--acc) text-white">
          <Leaf className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-tight text-(--ink)">QDC Stations</span>
          <span className="block truncate text-xs text-(--mute)">Farm &amp; store operations</span>
        </span>
        <span className="rounded-md border border-(--line) px-1.5 py-0.5 text-[10px] font-medium text-(--mute)">
          ERP
        </span>
      </Link>


      <nav aria-label="Main" className="flex flex-col gap-6 mt-6">
        <div>
          {sectionTitle("Workspace")}
          <div className="flex flex-col gap-1">{workspace.map(renderLink)}</div>
        </div>

        <div>
          {sectionTitle("Manage")}
          <div className="flex flex-col gap-1">
            {manageTop.map(renderLink)}
            {renderFinance()}
            {manageBottom.map(renderLink)}
          </div>
        </div>
      </nav>
    </aside>
  );
}