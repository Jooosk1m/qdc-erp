import { z } from "zod";
import { handle, readJson, requireUser, id } from "@/lib/api";
import { adjustStock } from "@/lib/services/inventory";

const schema = z.object({
  itemId: id,
  locationId: id,
  delta: z.number().min(-1_000_000_000).max(1_000_000_000).refine((n) => n !== 0 && Number(n.toFixed(2)) === n, "Non-zero, max 2 decimals."),
  reason: z.string().trim().min(1).max(255),
});

export const POST = handle(async (req) => {
  const u = await requireUser(["STOREKEEPER", "ADMIN"]);
  return adjustStock(u.id, await readJson(req, schema));
});
