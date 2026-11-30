import { handle, readJson, requireUser, paramId } from "@/lib/api";
import { supplierSchema } from "@/lib/supplier-schema";
import { updateSupplier, deleteSupplier } from "@/lib/services/suppliers";

export const PATCH = handle(async (req, ctx) => {
  const u = await requireUser(["STOREKEEPER", "FINANCE", "ADMIN"]);
  return updateSupplier(u.id, await paramId(ctx), await readJson(req, supplierSchema));
});

export const DELETE = handle(async (_req, ctx) => {
  const u = await requireUser(["STOREKEEPER", "FINANCE", "ADMIN"]);
  return deleteSupplier(u.id, await paramId(ctx));
});
