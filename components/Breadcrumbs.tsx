import Link from "next/link";
import { ChevronRight } from "lucide-react";
const names: Record<string,string> = {
  inventory:"Inventory", items:"Item catalog", requisitions:"Requisitions", new:"New request", edit:"Edit",
  purchasing:"Purchasing", replenishment:"Replenishment", "purchase-orders":"Purchase orders", suppliers:"Suppliers",
  users:"Users", receiving:"Receiving",
};
export default function Breadcrumbs({ path }: { path:string }) {
  const parts = path.split("/").filter(Boolean);
  return <nav aria-label="Breadcrumb" className="mb-3 text-sm text-ink-muted"><ol className="flex flex-wrap items-center">
    <li>{parts.length ? <Link className="inline-flex min-h-11 items-center hover:underline" href="/">Dashboard</Link> : <span aria-current="page">Workspace</span>}</li>
    {parts.map((part,i)=>{
      const text=names[part]??`Request #${part}`;
      return <li key={i} className="flex items-center"><ChevronRight size={14} className="mx-1" aria-hidden/>
        {i===parts.length-1?<span aria-current="page">{text}</span>:<Link href={"/"+parts.slice(0,i+1).join("/")} className="inline-flex min-h-11 items-center hover:underline">{text}</Link>}</li>;
    })}
  </ol></nav>;
}
