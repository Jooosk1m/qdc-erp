import Records from "../Records";
import { StatusBadge } from "../ui";
import { roleLabel } from "@/lib/nav";
import type { RoleName } from "@/lib/api";
import type { UserRow } from "./types";

type Props = {
  rows: UserRow[];
  currentUserId: number;
  busy: boolean;
  onEdit: (u: UserRow) => void;
  onResetPassword: (u: UserRow) => void;
  onToggleActive: (u: UserRow) => void;
  onDelete: (u: UserRow) => void;
};

export default function UserTable({ rows, currentUserId, busy, onEdit, onResetPassword, onToggleActive, onDelete }: Props) {
  return <Records noun="user" rows={rows} columns={[
    {name:"Employee",value:u=>u.fullName,render:u=><><strong>{u.fullName}{u.id===currentUserId?" (you)":""}</strong><small className="block break-all text-ink-muted">{u.email}</small></>},
    {name:"Role",value:u=>roleLabel[u.role.name as RoleName]??u.role.name},
    {name:"Department",value:u=>u.department?.name??"—"},
    {name:"Status",value:u=>u.isActive?"Active":"Inactive",render:u=><StatusBadge status={u.isActive?"ACTIVE":"INACTIVE"}/>},
  ]} actions={u=>[
    {label:"Edit account",perform:()=>onEdit(u)},{label:"Reset password",perform:()=>onResetPassword(u)},
    ...(u.id===currentUserId?[]:[{label:u.isActive?"Deactivate":"Activate",disabled:busy,perform:()=>onToggleActive(u)},
    {label:"Delete account",danger:true,perform:()=>onDelete(u)}]),
  ]}/>;
}
