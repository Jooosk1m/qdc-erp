"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { navFor } from "@/lib/nav";
import { useLoad } from "@/lib/client";
import type { RoleName } from "@/lib/api";
import type { RequisitionRow } from "./requisitions/types";
import type { StockRow } from "./inventory/types";
import Modal from "./inventory/Modal";
import { input } from "./ui";

export default function SearchWorkspace({role,close}:{role:RoleName;close:()=>void}) {
  const [term,setTerm]=useState("");
  const query=term.trim().toLowerCase();
  const modules=navFor(role).flatMap(s=>s.items);
  const reqs=useLoad<RequisitionRow[]>(query.length>=2?"/api/requisitions":null);
  const stock=useLoad<StockRow[]>(query.length>=2 && modules.some(m=>m.href==="/inventory")?"/api/stock":null);
  const pages=modules.flatMap(m=>m.children??[{label:m.label,href:m.href}]);
  if(role==="REQUESTOR") pages.push({label:"New requisition",href:"/requisitions/new"});
  if(role==="ADMIN"||role==="STOREKEEPER") pages.push({label:"Item catalog",href:"/inventory/items"});
  const results=[
    ...pages.filter(p=>p.label.toLowerCase().includes(query)).map(p=>({...p,detail:"Page"})),
    ...(query.length<2?[]:(reqs.data??[]).filter(r=>[r.rfNumber,r.purpose].some(v=>v.toLowerCase().includes(query))).slice(0,8).map(r=>({label:r.rfNumber,detail:r.purpose,href:`/requisitions/${r.id}`}))),
    ...(query.length<2?[]:(stock.data??[]).filter(r=>r.item.name.toLowerCase().includes(query)).slice(0,8).map(r=>({label:r.item.name,detail:r.location.name,href:`/inventory?stock=${r.id}`}))),
  ];
  return <Modal title="Search workspace" onClose={close}>
    <div onKeyDown={event=>{
      const links=Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>("li a"));
      const index=links.indexOf(document.activeElement as HTMLAnchorElement);
      if(event.key==="Enter" && event.target instanceof HTMLInputElement && links.length){event.preventDefault();links[0].click();}
      if(event.key==="ArrowDown" && links.length){event.preventDefault();links[(index+1)%links.length].focus();}
      if(event.key==="ArrowUp" && index>=0){event.preventDefault();if(index===0) event.currentTarget.querySelector("input")?.focus();else links[index-1].focus();}
    }}>
    <label className="relative block"><Search size={18} aria-hidden className="absolute left-3 top-3.5 text-ink-muted"/>
      <input data-initial-focus autoFocus type="search" value={term} onChange={e=>setTerm(e.target.value)} aria-label="Search pages and records" placeholder="Search pages or requisition numbers" className={`${input} pl-10`}/>
    </label>
    <ul className="mt-3 max-h-[48dvh] divide-y divide-line overflow-auto">{results.map(r=><li key={r.href}><Link href={r.href} onClick={close} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 px-2 hover:bg-sage">
      <span className="font-medium">{r.label}</span><span className="text-sm text-ink-muted">{r.detail}</span></Link></li>)}</ul>
    {query.length>=2 && (reqs.loading || (modules.some(m=>m.href==="/inventory") && stock.loading)) && <p role="status">Searching records…</p>}
    {!results.length && <p className="py-2 text-sm text-ink-muted">No matches. Try an item name or requisition number.</p>}
    {query.length>=2 && (reqs.error||stock.error) && <button className="text-sm underline" onClick={()=>{reqs.reload();stock.reload();}}>Retry record search</button>}
    </div>
  </Modal>;
}
