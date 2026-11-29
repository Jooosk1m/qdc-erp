import { prisma } from "@/lib/prisma";
import { handle, readJson, requireUser } from "@/lib/api";
import { itemSchema } from "@/lib/item-schema";
import { createItem } from "@/lib/services/catalog";

// includes inactive items (the manage screen shows them; /api/lookups hides them)
export const GET = handle(async () => {
  await requireUser(["STOREKEEPER", "ADMIN"]);
  return prisma.item.findMany({ include: { category: true, unit: true }, orderBy: { name: "asc" } });
});

export const POST = handle(async (req) => {
  const u = await requireUser(["STOREKEEPER", "ADMIN"]);
  return createItem(u.id, await readJson(req, itemSchema));
});
