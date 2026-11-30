"use client";

import { useId, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown, Columns3, MoreHorizontal } from "lucide-react";
import Pagination from "./Pagination";

export type Column<T> = { name: string; value: (row: T) => string | number; render?: (row: T) => ReactNode };
type Action = { label: string; perform: () => void; disabled?: boolean; danger?: boolean };

function RowActions({ actions, name }: { actions: Action[]; name: string }) {
  const id = useId();
  return <>
    <button type="button" popoverTarget={id} aria-label={`Actions for ${name}`} className="grid size-11 place-items-center rounded-md hover:bg-sage"><MoreHorizontal size={19}/></button>
    <div popover="auto" id={id} aria-label={`Actions for ${name}`} className="record-popover">
      <p className="mb-1 border-b border-line px-3 py-2 text-sm font-semibold">{name}</p>
      {actions.map(a => <button key={a.label} disabled={a.disabled} type="button" className={`block w-full rounded-md px-3 text-left text-sm hover:bg-sage disabled:opacity-50 ${a.danger ? "text-clay" : ""}`}
        onClick={e => { e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); a.perform(); }}>{a.label}</button>)}
    </div>
  </>;
}

export default function Records<T extends { id: number }>({ rows, columns, noun, actions, exportRows, defaultPageSize = 20 }: {
  rows: T[]; columns: Column<T>[]; noun: string; actions?: (row:T) => Action[];
  exportRows?: (rows:T[]) => void; defaultPageSize?: number;
}) {
  const [sort, setSort] = useState({ key:"", descending:false });
  const [hidden, setHidden] = useState<string[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [page, setPage] = useState(1);
  const config = useId();
  const sortColumn = columns.find(col => col.name === sort.key);
  const sorted = sortColumn ? [...rows].sort((a,b) => {
    const v = sortColumn.value(a), w = sortColumn.value(b);
    return (typeof v === "number" && typeof w === "number" ? v-w : String(v).localeCompare(String(w), "en", { numeric:true })) * (sort.descending ? -1 : 1);
  }) : rows;
  const pageCount = Math.max(1,Math.ceil(rows.length/defaultPageSize));
  const current = Math.min(page,pageCount);
  const visible = sorted.slice((current-1)*defaultPageSize,current*defaultPageSize);
  const cols = columns.filter(c => !hidden.includes(c.name));
  const picked = rows.filter(r => selected.includes(r.id));
  const allChecked = visible.length > 0 && visible.every(r => selected.includes(r.id));
  function check(row:T) { setSelected(ids => ids.includes(row.id) ? ids.filter(id=>id!==row.id) : [...ids,row.id]); }
  function changeSort(key:string) { setSort({key,descending:key===sort.key && !sort.descending}); setPage(1); }

  return <section aria-label={`${noun} records`} className="register">
    <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3 py-1">
      <span className="text-sm font-medium">{rows.length} {noun}{rows.length === 1 ? "" : "s"}</span>
      <div className="flex flex-wrap items-center gap-3">
        {exportRows && picked.length>0 && <button onClick={()=>exportRows(picked)} className="text-sm text-accent underline">Export selected ({picked.length})</button>}
        <button popoverTarget={config} className="inline-flex items-center gap-2 px-2 text-sm"><Columns3 size={16}/>Table options</button>
      </div>
      <div popover="auto" id={config} className="record-popover">
        <label className="mb-2 block text-sm font-semibold">Sort by
          <select className="mt-1 block w-full rounded-md border border-line px-2" value={sort.key} onChange={e=>{setSort({key:e.target.value,descending:false});setPage(1);}}>
            <option value="">Original order</option>{columns.map(c=><option key={c.name}>{c.name}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!sort.key} checked={sort.descending} onChange={()=>changeSort(sort.key)}/>Descending</label>
        <p className="mt-2 text-sm font-semibold">Visible columns</p>
        {columns.map((c,i)=><label key={c.name} className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={i===0} checked={!hidden.includes(c.name)} onChange={()=>setHidden(h=>h.includes(c.name)?h.filter(n=>n!==c.name):[...h,c.name])}/>{c.name}</label>)}
      </div>
    </div>
    <div tabIndex={0} role="region" aria-label={`Scrollable ${noun} table`} className="register-scroll hidden md:block">
      <table><caption className="sr-only">{noun} records</caption><thead><tr>
        {exportRows && <th><label className="grid size-11 place-items-center"><input type="checkbox" aria-label="Select this page" checked={allChecked} onChange={()=>setSelected(ids=>allChecked?ids.filter(id=>!visible.some(r=>r.id===id)):[...new Set([...ids,...visible.map(r=>r.id)])])}/></label></th>}
        {cols.map(c=><th key={c.name} scope="col" aria-sort={sort.key===c.name?(sort.descending?"descending":"ascending"):"none"}>
          <span className="hidden print:inline">{c.name}</span><button className="inline-flex items-center gap-1 whitespace-nowrap" onClick={()=>changeSort(c.name)}>{c.name}{sort.key!==c.name?<ChevronsUpDown size={13}/>:sort.descending?<ArrowDown size={13}/>:<ArrowUp size={13}/>}</button></th>)}
        {actions && <th><span className="sr-only">Actions</span></th>}
      </tr></thead><tbody>{visible.map(r=><tr key={r.id}>
        {exportRows && <td><label className="grid size-11 place-items-center"><input type="checkbox" aria-label={`Select ${cols[0].value(r)}`} checked={selected.includes(r.id)} onChange={()=>check(r)}/></label></td>}
        {cols.map(c=><td key={c.name}>{c.render?c.render(r):c.value(r)}</td>)}
        {actions && <td><RowActions actions={actions(r)} name={String(cols[0].value(r))}/></td>}
      </tr>)}</tbody></table>
    </div>
    <ul className="divide-y divide-line border-t border-line md:hidden">{visible.map(r=><li key={r.id} className="p-4">
      <div className="flex items-center justify-between gap-2"><div className="font-semibold">{cols[0].render?.(r)??cols[0].value(r)}</div>
        {actions && <RowActions actions={actions(r)} name={String(cols[0].value(r))}/>}
        {exportRows && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected.includes(r.id)} onChange={()=>check(r)}/>Select</label>}
      </div>
      <dl className="mt-2 grid gap-1 text-sm">{cols.slice(1).map(c=><div key={c.name} className="grid grid-cols-[minmax(6rem,35%)_1fr] gap-2"><dt className="text-ink-muted">{c.name}</dt><dd className="break-words">{c.render?.(r)??c.value(r)}</dd></div>)}</dl>
    </li>)}</ul>
    {pageCount>1 && <Pagination total={rows.length} noun={noun} page={current} pageCount={pageCount} onPage={setPage}/>}
  </section>;
}
