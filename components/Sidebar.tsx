import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { isActive, navFor } from "@/lib/nav";
import type { RoleName } from "@/lib/api";

export default function Sidebar({ role, path, close, collapsed = false, onExpand }: { role: RoleName; path: string; close?: () => void; collapsed?: boolean; onExpand?: () => void }) {
  return <div className={`rail shell-sidebar-content flex min-h-full flex-col py-5 ${collapsed ? "is-collapsed px-2" : "px-4"}`}>
    <Link href="/" onClick={close} title="CADIACI dashboard" className="mb-8 flex min-h-11 items-center gap-3 px-2">
      <Image src="/cadiaci_logo.png" alt="" width={44} height={44} className="size-11 shrink-0 object-contain" priority />
      <span className="sidebar-label"><strong className="block text-xl tracking-tight">CADIACI</strong><span className="text-xs text-shell-muted">Agricultural training school</span></span>
    </Link>
    <nav aria-label="Main navigation" className="space-y-6">
      {navFor(role).map(section=><div key={section.label}>
        <p className="sidebar-label mb-1 px-3 text-xs font-semibold text-shell-muted">{section.label}</p>
        {section.items.map(item => item.children ? (
          <details key={`${item.href}-${path}`} className="rail-group" open={isActive(path, item.href)}>
            <summary className="rail-link" title={collapsed ? item.label : undefined} onClick={collapsed ? (event)=>{event.preventDefault();const group=event.currentTarget.parentElement;if(group instanceof HTMLDetailsElement)group.open=true;onExpand?.();} : undefined}>
              <item.icon size={18} aria-hidden />
              <span className="sidebar-label">{item.label}</span>
              <ChevronRight size={16} className="rail-chevron sidebar-label" aria-hidden />
            </summary>
            <div className="rail-sub">
              {item.children.map(child => (
                <Link key={child.href} href={child.href} onClick={close} className="rail-link"
                  aria-current={path === child.href ? "page" : undefined}>
                  <span className="sidebar-label">{child.label}</span>
                </Link>
              ))}
            </div>
          </details>
        ) : (
          <Link key={item.href} href={item.href} onClick={close} className="rail-link"
            aria-current={isActive(path, item.href) ? "location" : undefined} title={collapsed ? item.label : undefined}>
            <item.icon size={18} aria-hidden /><span className="sidebar-label">{item.label}</span>
          </Link>
        ))}
      </div>)}
    </nav>
  </div>;
}
