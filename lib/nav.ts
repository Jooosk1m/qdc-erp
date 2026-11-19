import {
  BarChart3,
  Boxes,
  Factory,
  LayoutDashboard,
  Settings,
  ShoppingCart,
  Tractor,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavChild = { label: string; href: string };

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  children?: NavChild[];
};

export type NavSection = { label: string; items: NavItem[] };

export const navSections: NavSection[] = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", href: "/", icon: LayoutDashboard },
      { label: "Inventory", href: "/inventory", icon: Boxes },
      { label: "Production", href: "/production", icon: Factory },
      { label: "Farm", href: "/farm", icon: Tractor },
    ],
  },
  {
    label: "Manage",
    items: [
      { label: "Purchasing", href: "/purchasing", icon: ShoppingCart },
      {
        label: "Finance",
        href: "/finance",
        icon: Wallet,
        // Sub-pages are placeholders: create app/(app)/finance/<name>/page.tsx for each.
        children: [
          { label: "Expenses", href: "/finance/expenses" },
          { label: "Reports", href: "/finance/reports" },
          { label: "Transactions", href: "/finance/transactions" },
        ],
      },
      { label: "Sales & reports", href: "/reports", icon: BarChart3 },
      { label: "Settings & users", href: "/settings", icon: Settings },
    ],
  },
];

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function isChildActive(pathname: string, parent: NavItem, child: NavChild) {
  // "Overview" shares the parent's href, so it only matches exactly.
  if (child.href === parent.href) return pathname === child.href;
  return isActive(pathname, child.href);
}

export function titleFor(pathname: string): { title: string; parent?: string } {
  for (const section of navSections) {
    for (const item of section.items) {
      const child = item.children?.find(
        (c) => c.href !== item.href && isChildActive(pathname, item, c),
      );
      if (child) return { title: child.label, parent: item.label };
      if (isActive(pathname, item.href)) return { title: item.label };
    }
  }
  return { title: "QDC Stations" };
}