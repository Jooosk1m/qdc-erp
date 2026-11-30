import Link from "next/link";
import { ChevronRight, Sprout } from "lucide-react";
import { isActive, navFor } from "@/lib/nav";
import type { RoleName } from "@/lib/api";

export default function Sidebar({ role, path, close }: { role: RoleName; path: string; close?: () => void }) {
  return <div className="rail flex min-h-full flex-col px-4 py-5">
    <Link href="/" onClick={close} className="mb-8 flex min-h-11 items-center gap-3 px-2">
      <Sprout size={31} strokeWidth={1.6} aria-hidden/><span><strong className="block text-xl tracking-tight">CADIACI</strong>{" "}<span className="text-xs text-shell-muted">Agricultural training school</span></span>
    </Link>
    <nav aria-label="Main navigation" className="space-y-6">
      {navFor(role).map(section=><div key={section.label}>
        <p className="mb-1 px-3 text-xs font-semibold text-shell-muted">{section.label}</p>
        {section.items.map(item => item.children ? (
          <details key={`${item.href}-${path}`} className="rail-group" open={isActive(path, item.href)}>
            <summary className="rail-link">
              <item.icon size={18} aria-hidden />
              {item.label}
              <ChevronRight size={16} className="rail-chevron" aria-hidden />
            </summary>
            <div className="rail-sub">
              {item.children.map(child => (
                <Link key={child.href} href={child.href} onClick={close} className="rail-link"
                  aria-current={path === child.href ? "page" : undefined}>
                  {child.label}
                </Link>
              ))}
            </div>
          </details>
        ) : (
          <Link key={item.href} href={item.href} onClick={close} className="rail-link"
            aria-current={isActive(path, item.href) ? "location" : undefined}>
            <item.icon size={18} aria-hidden />{item.label}
          </Link>
        ))}
      </div>)}
    </nav>
  </div>;
}
