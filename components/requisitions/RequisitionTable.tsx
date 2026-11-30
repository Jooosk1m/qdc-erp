import Link from "next/link";
import Records from "../Records";
import { fmtDate, StatusBadge, label } from "../ui";
import type { RequisitionRow } from "./types";

export default function RequisitionTable({rows,exportRows}:{rows:RequisitionRow[];exportRows:(rows:RequisitionRow[])=>void}) {
  return <Records rows={rows} noun="requisition" defaultPageSize={10} exportRows={exportRows} columns={[
    {name:"RF number",value:r=>r.rfNumber,render:r=><Link className="inline-flex min-h-11 items-center font-semibold text-accent underline" href={`/requisitions/${r.id}`}>{r.rfNumber}</Link>},
    {name:"Purpose",value:r=>r.purpose,render:r=><><span>{r.purpose}</span><small className="block text-ink-muted">{r.items.length} items</small></>},
    {name:"Department",value:r=>r.department.name},{name:"Requested by",value:r=>r.requestedBy.fullName},
    {name:"Status",value:r=>label(r.status),render:r=><StatusBadge status={r.status}/>},
    {name:"Date",value:r=>r.createdAt,render:r=>fmtDate(r.createdAt)},
  ]}/>;
}
