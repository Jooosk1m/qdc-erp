import { handle, readJson, requireUser, paramId } from "@/lib/api";
import { itemSchema } from "@/lib/item-schema";
import { updateItem, deleteItem } from "@/lib/services/catalog";

export const PATCH = handle(async (req, ctx) => {
  const u = await requireUser(["STOREKEEPER", "ADMIN"]);
  return updateItem(u.id, await paramId(ctx), await readJson(req, itemSchema));
});

export const DELETE = handle(async (_req, ctx) => {
  const u = await requireUser(["STOREKEEPER", "ADMIN"]);
  return deleteItem(u.id, await paramId(ctx));
});
