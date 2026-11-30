"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { Menu, Search, X } from "lucide-react";
import type { AuthUser } from "@/lib/api";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import Breadcrumbs from "./Breadcrumbs";
import Feedback from "./Feedback";

const SearchWorkspace = dynamic(()=>import("./SearchWorkspace"));
export default function AppShell({ children,user }:{ children:ReactNode; user:AuthUser }) {
  const path=usePathname();
  const drawer=useRef<HTMLDialogElement>(null);
  const [search,setSearch]=useState(false);
  const [sidebarCollapsed,setSidebarCollapsed]=useState(false);
  useEffect(()=>{
    const shortcut=(e:KeyboardEvent)=>{if ((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){
      e.preventDefault(); if(!document.querySelector("dialog[open]")) setSearch(true);
    }};
    const wide=window.matchMedia("(min-width:64rem)");
    const resize=()=>{if(wide.matches) drawer.current?.close();};
    window.addEventListener("keydown",shortcut);wide.addEventListener("change",resize);
    return ()=>{window.removeEventListener("keydown",shortcut);wide.removeEventListener("change",resize);};
  },[]);
  return <>
    <a href="#main" className="skip-link">Skip to content</a>
    <aside id="primary-sidebar" className={`shell-nav rail shell-sidebar fixed inset-y-0 left-0 hidden overflow-auto lg:block ${sidebarCollapsed ? "is-collapsed w-[4.5rem]" : "w-60"}`}>
      <Sidebar role={user.role} path={path} collapsed={sidebarCollapsed} onExpand={()=>setSidebarCollapsed(false)}/>
    </aside>
    <dialog ref={drawer} className="rail shell-nav fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-72 max-w-[88vw] overflow-y-auto" aria-label="Workspace navigation">
      <button className="absolute top-3 right-2 grid size-11 place-items-center" onClick={()=>drawer.current?.close()} aria-label="Close navigation"><X size={18}/></button>
      <Sidebar role={user.role} path={path} close={()=>drawer.current?.close()}/>
    </dialog>
    <div className={`shell-workspace ${sidebarCollapsed ? "lg:ml-[4.5rem]" : "lg:ml-60"}`}><Topbar user={user} sidebarCollapsed={sidebarCollapsed} toggleSidebar={()=>setSidebarCollapsed(value=>!value)}>
      <button className="grid size-11 place-items-center lg:hidden" aria-label="Open navigation" onClick={()=>drawer.current?.showModal()}><Menu size={20}/></button>
      <button onClick={()=>setSearch(true)} className="flex min-h-11 items-center gap-2 rounded-md px-2 text-sm text-ink-muted hover:bg-sage"><Search size={17}/>Search<span className="hidden rounded border border-line px-1.5 text-xs sm:inline">⌘ / Ctrl K</span></button>
    </Topbar>
    <main id="main" tabIndex={-1} className="shell-body shell-watermark"><Breadcrumbs path={path}/>{children}</main></div>
    {search && <SearchWorkspace role={user.role} close={()=>setSearch(false)}/>}
    <Feedback/>
  </>;
}
