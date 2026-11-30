import { actionRoute } from "@/lib/api";
import { setSupplierActive } from "@/lib/services/suppliers";

const ROLES = ["STOREKEEPER", "FINANCE", "ADMIN"] as const;

export const POST = actionRoute({
  activate:   { roles: [...ROLES], run: (u, id) => setSupplierActive(u.id, id, true) },
  deactivate: { roles: [...ROLES], run: (u, id) => setSupplierActive(u.id, id, false) },
});
