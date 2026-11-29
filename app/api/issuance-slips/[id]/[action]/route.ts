import { actionRoute } from "@/lib/api";
import { acknowledgeIssuance, voidIssuanceSlip } from "@/lib/services/requisition";

export const POST = actionRoute({
  acknowledge: { roles: ["REQUESTOR"],            run: (u, id) => acknowledgeIssuance(u.id, id) }, // service: only the requestor of that RF
  void:        { roles: ["STOREKEEPER", "ADMIN"], run: (u, id) => voidIssuanceSlip(u.id, id) },
});
