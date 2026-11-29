import { z } from "zod";
import { actionRoute, readJson, date } from "@/lib/api";
import { sendPurchaseOrder, cancelPurchaseOrder } from "@/lib/services/purchasing";

const send = z.object({ expectedDate: date.optional() });

export const POST = actionRoute({
  send:   { roles: ["STOREKEEPER", "FINANCE", "ADMIN"], run: async (u, id, req) => sendPurchaseOrder(u.id, id, (await readJson(req, send)).expectedDate) },
  cancel: { roles: ["STOREKEEPER", "FINANCE", "ADMIN"], run: (u, id) => cancelPurchaseOrder(u.id, id) },
});
