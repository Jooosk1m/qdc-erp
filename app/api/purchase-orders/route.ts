import { z } from "zod";
import { handle, requireUser, STAFF } from "@/lib/api";
import { listPurchaseOrders } from "@/lib/services/queries";

const status = z.enum(["DRAFT", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"]).optional();

export const GET = handle(async (req) => {
  await requireUser(STAFF);
  const s = status.parse(new URL(req.url).searchParams.get("status") ?? undefined);
  return listPurchaseOrders(s ? { status: s } : {});
});
