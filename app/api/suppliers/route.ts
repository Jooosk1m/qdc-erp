import { prisma } from "@/lib/prisma";
import { handle, readJson, requireUser, STAFF } from "@/lib/api";
import { supplierSchema } from "@/lib/supplier-schema";
import { createSupplier } from "@/lib/services/suppliers";

// includes inactive suppliers and how often each one is used
export const GET = handle(async () => {
  await requireUser(STAFF);
  return prisma.supplier.findMany({
    include: { _count: { select: { quotations: true, purchaseOrders: true } } },
    orderBy: { name: "asc" },
  });
});

export const POST = handle(async (req) => {
  const u = await requireUser(["STOREKEEPER", "FINANCE", "ADMIN"]);
  return createSupplier(u.id, await readJson(req, supplierSchema));
});
