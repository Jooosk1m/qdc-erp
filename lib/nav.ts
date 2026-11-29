import {
  Boxes,
  ClipboardList,
  LayoutDashboard,
  PackageCheck,
  Settings,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";
import type { RoleName } from "@/lib/api";

export type NavChild = { label: string; href: string };

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  children?: NavChild[];
  /** Roles that see this item. Omit = everyone. (Hiding a link is NOT security; the API checks roles.) */
  roles?: RoleName[];
};

export type NavSection = { label: string; items: NavItem[] };

const STAFF: RoleName[] = ["STOREKEEPER", "FINANCE", "PRESIDENT", "ADMIN"];

export const roleLabel: Record<RoleName, string> = {
  REQUESTOR: "Requestor",
  DEPT_HEAD: "Department head",
  STOREKEEPER: "Storekeeper",
  FINANCE: "Finance",
  PRESIDENT: "President",
  ADMIN: "Administrator",
};

export const navSections: NavSection[] = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", href: "/", icon: LayoutDashboard },
      { label: "Requisitions", href: "/requisitions", icon: ClipboardList, roles: ["REQUESTOR", "DEPT_HEAD", "STOREKEEPER", "ADMIN"] },
      { label: "Inventory", href: "/inventory", icon: Boxes, roles: STAFF },
      { label: "Receiving", href: "/receiving", icon: PackageCheck, roles: ["STOREKEEPER", "ADMIN"] },
    ],
  },
  {
    label: "Manage",
    items: [
      {
        label: "Purchasing",
        href: "/purchasing",
        icon: ShoppingCart,
        roles: STAFF,
        children: [
          { label: "Replenishment", href: "/purchasing/replenishment" },
          { label: "Purchase orders", href: "/purchasing/purchase-orders" },
        ],
      },
      { label: "Settings", href: "/settings", icon: Settings, roles: ["ADMIN"] },
    ],
  },
];

export function navFor(role: RoleName): NavSection[] {
  return navSections
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.roles || i.roles.includes(role)) }))
    .filter((s) => s.items.length > 0);
}

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function isChildActive(pathname: string, parent: NavItem, child: NavChild) {
  // A child that shares the parent's href only matches exactly.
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
  return { title: "CADIACI ERP" };
}
