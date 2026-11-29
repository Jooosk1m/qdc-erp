import { z } from "zod";
import { handle, readJson, requireUser, id, money } from "@/lib/api";
import { receiveDelivery } from "@/lib/services/receiving";

const line = z.object({
  poItemId: id,
  qtyDelivered: z.number().positive().max(1_000_000_000),
  qtyAccepted: money,
  discrepancy: z.object({
    type: z.enum(["DAMAGED", "WRONG_ITEM", "SHORT_DELIVERY", "OTHER"]),
    description: z.string().trim().max(255).optional(),
  }).optional(),
});

const schema = z.object({
  purchaseOrderId: id,
  locationId: id,
  supplierDrNumber: z.string().trim().max(50).optional(),
  lines: z.array(line).min(1).max(100),
});

export const POST = handle(async (req) => {
  const u = await requireUser(["STOREKEEPER", "ADMIN"]);
  return receiveDelivery(u.id, await readJson(req, schema));
});
