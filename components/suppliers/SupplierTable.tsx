import Records from "../Records";
import type { Supplier } from "./types";
import { usageOf } from "./types";

type Props = {
  rows: Supplier[];
  canManage: boolean;
  busy: boolean;
  onEdit: (s: Supplier) => void;
  onToggleActive: (s: Supplier) => void;
  onDelete: (s: Supplier) => void;
};

export default function SupplierTable({ rows, canManage, busy, onEdit, onToggleActive, onDelete }: Props) {
  return <Records noun="supplier" rows={rows} columns={[
    {name:"Supplier",value:s=>s.name,render:s=><><strong>{s.name}</strong>{!s.isActive && " · Inactive"}<small className="block text-ink-muted">{s.address}</small></>},
    {name:"Contact person",value:s=>s.contactPerson??"—"},{name:"Phone",value:s=>s.phone??"—"},{name:"Email",value:s=>s.email??"—"},
    {name:"Used in",value:usageOf,render:s=>`${s._count.quotations} quotations · ${s._count.purchaseOrders} purchase orders`},
  ]} actions={canManage?s=>[{label:"Edit supplier",perform:()=>onEdit(s)},
    {label:s.isActive?"Deactivate":"Activate",disabled:busy,perform:()=>onToggleActive(s)},
    ...(usageOf(s)===0?[{label:"Delete supplier",danger:true,perform:()=>onDelete(s)}]:[]),
  ]:undefined}/>;
}
