import { z } from "zod";
import { handle, requireUser, STAFF } from "@/lib/api";
import { stockOverview, lowStockItems } from "@/lib/services/queries";

const query = z.object({ locationId: z.coerce.number().int().positive().optional(), low: z.enum(["1"]).optional() });

export const GET = handle(async (req) => {
  await requireUser(STAFF);
  const raw = Object.fromEntries(new URL(req.url).searchParams);
  const { locationId, low } = query.parse(raw);
  return low ? lowStockItems() : stockOverview(locationId);
});
