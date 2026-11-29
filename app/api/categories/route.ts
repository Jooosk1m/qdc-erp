import { z } from "zod";
import { handle, readJson, requireUser } from "@/lib/api";
import { createCategory } from "@/lib/services/catalog";

const schema = z.object({ name: z.string().trim().min(1).max(100) });

export const POST = handle(async (req) => {
  const u = await requireUser(["STOREKEEPER", "ADMIN"]);
  return createCategory(u.id, (await readJson(req, schema)).name);
});
