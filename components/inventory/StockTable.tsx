"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Settings2, Search, SlidersHorizontal } from "lucide-react";
import { useLoad } from "@/lib/client";
import { btnPrimary, btnSecondary, ErrorNote, fmtQty, input } from "@/components/ui";
import PageHeader from "@/components/PageHeader";
import Records from "../Records";
import { ListSkeleton,EmptyState } from "../purchasing/shared";
import AdjustForm from "./AdjustForm";
import type { StockLookups, StockRow } from "./types";

const isLow = (r: StockRow) => Number(r.onHand) <= Number(r.item.reorderPoint);

function Status({ r }: { r: StockRow }) {
  const [label, cls] =
    Number(r.onHand) <= 0 ? ["Out", "bg-red-100 text-red-800"]
    : isLow(r) ? ["Low", "bg-amber-100 text-amber-800"]
    : ["In stock", "bg-ground text-ink-muted"];
  return <span className={`rounded px-2 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}

export default function StockTable({ canAdjust }: { canAdjust: boolean }) {
  const params=useSearchParams();
  return <StockView key={params.get("stock")??"all"} selectedStock={params.get("stock")} low={params.get("low")==="1"} canAdjust={canAdjust}/>;
}
function StockView({canAdjust,selectedStock,low}:{canAdjust:boolean;selectedStock:string|null;low:boolean}) {
  const router = useRouter();
  const [locationId, setLocationId] = useState("");
  const [q, setQ] = useState("");
  const [panel, setPanel] = useState<{ itemId: string; locationId: string } | null>(null);

  const stock = useLoad<StockRow[]>("/api/stock");
  const lookups = useLoad<StockLookups>("/api/lookups");

  const all = stock.data ?? [];
  const lowCount = all.filter(isLow).length;
  const rows = all.filter(
    (r) =>
      (!selectedStock || String(r.id)===selectedStock) &&
      (!locationId || String(r.locationId) === locationId) &&
      (!low || isLow(r)) &&
      r.item.name.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <>
      <PageHeader title="Inventory" description={stock.data ? `${all.length} stock lines across ${new Set(all.map(r => r.locationId)).size} locations` : undefined}>
        {canAdjust && <>
          <Link href="/inventory/items" className={btnSecondary}><Settings2 size={16} aria-hidden />Manage items</Link>
          <button disabled={!stock.data || !lookups.data} onClick={() => setPanel({ itemId: "", locationId: "" })} className={btnPrimary}>
            <SlidersHorizontal size={16} aria-hidden />Adjust stock
          </button>
        </>}
      </PageHeader>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input aria-label="Search items" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} className={`${input} pl-9`} />
          </div>
          <select aria-label="Location" value={locationId} onChange={(e) => setLocationId(e.target.value)} className={`${input} sm:w-auto`}>
            <option value="">All locations</option>
            {lookups.data?.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          {selectedStock && <Link href="/inventory" className={btnSecondary}>Show all stock</Link>}
          <label className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={low} className="size-4 accent-accent"
              onChange={e => router.push(e.target.checked ? "/inventory?low=1" : "/inventory", { scroll: false })} />
            Low stock only ({lowCount})
          </label>
        </div>

        {panel && lookups.data && (
          <AdjustForm
            lookups={lookups.data}
            stock={all}
            initial={panel}
            onClose={() => setPanel(null)}
            onSaved={() => { setPanel(null); stock.reload(); }}
          />
        )}

        {(stock.error||lookups.error) && <ErrorNote retry={stock.error?stock.reload:lookups.reload}>{stock.error??lookups.error}</ErrorNote>}
        {stock.loading && <ListSkeleton/>}
        {stock.data && !rows.length && <EmptyState>{low&&!lowCount?"All stock is above its reorder point.":"No stock matches this view."} <button className="underline" onClick={()=>{setQ("");setLocationId("");router.push("/inventory");}}>View all stock</button></EmptyState>}
        {rows.length>0 && <Records noun="stock line" rows={rows} columns={[
          {name:"Item",value:r=>r.item.name},{name:"Location",value:r=>r.location.name},
          {name:"Available",value:r=>Number(r.available),render:r=><strong>{fmtQty(r.available)} {r.item.unit.abbreviation}</strong>},
          {name:"On hand",value:r=>Number(r.onHand),render:r=>fmtQty(r.onHand)},
          {name:"Reserved",value:r=>Number(r.reserved),render:r=>fmtQty(r.reserved)},
          {name:"Reorder at",value:r=>Number(r.item.reorderPoint),render:r=>fmtQty(r.item.reorderPoint)},
          {name:"Status",value:r=>Number(r.onHand)<=0?"Out":isLow(r)?"Low":"In stock",render:r=><Status r={r}/>},
        ]} actions={canAdjust?r=>[{label:"Adjust stock",disabled:!lookups.data,perform:()=>setPanel({itemId:String(r.itemId),locationId:String(r.locationId)})}]:undefined}/>}
      </div>
    </>
  );
}
