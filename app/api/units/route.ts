import { z } from "zod";
import { handle, readJson, requireUser } from "@/lib/api";
import { createUnit } from "@/lib/services/catalog";

const schema = z.object({ name: z.string().trim().min(1).max(50), abbreviation: z.string().trim().min(1).max(10) });

export const POST = handle(async (req) => {
  const u = await requireUser(["STOREKEEPER", "ADMIN"]);
  const b = await readJson(req, schema);
  return createUnit(u.id, b.name, b.abbreviation);
});
