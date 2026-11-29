import { actionRoute } from "@/lib/api";
import { setItemActive } from "@/lib/services/catalog";

export const POST = actionRoute({
  activate:   { roles: ["STOREKEEPER", "ADMIN"], run: (u, id) => setItemActive(u.id, id, true) },
  deactivate: { roles: ["STOREKEEPER", "ADMIN"], run: (u, id) => setItemActive(u.id, id, false) },
});
