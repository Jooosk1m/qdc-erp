import { prisma } from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { assertRole, audit, type Tx } from "./shared";

const MANAGERS = ["STOREKEEPER", "FINANCE", "ADMIN"];

export type SupplierInput = {
  name: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
};

async function assertNameFree(tx: Tx, name: string, exceptId?: number) {
  const clash = await tx.supplier.findUnique({ where: { name } });
  if (clash && clash.id !== exceptId) throw new Error("A supplier with that name already exists.");
}

const data = (i: SupplierInput) => ({
  name: i.name.trim(),
  contactPerson: i.contactPerson?.trim() || null,
  email: i.email?.trim() || null,
  phone: i.phone?.trim() || null,
  address: i.address?.trim() || null,
});

export async function createSupplier(userId: number, input: SupplierInput) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, MANAGERS);
    const d = data(input);
    await assertNameFree(tx, d.name);
    const s = await tx.supplier.create({ data: d });
    await audit(tx, userId, "CREATE", "Supplier", s.id);
    return s;
  });
}

export async function updateSupplier(userId: number, supplierId: number, input: SupplierInput) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, MANAGERS);
    await tx.supplier.findUniqueOrThrow({ where: { id: supplierId } });
    const d = data(input);
    await assertNameFree(tx, d.name, supplierId);
    const s = await tx.supplier.update({ where: { id: supplierId }, data: d });
    await audit(tx, userId, "UPDATE", "Supplier", supplierId);
    return s;
  });
}

// Hidden from new quotations; old quotations and purchase orders keep working.
export async function setSupplierActive(userId: number, supplierId: number, active: boolean) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, MANAGERS);
    const s = await tx.supplier.update({ where: { id: supplierId }, data: { isActive: active } });
    await audit(tx, userId, active ? "ACTIVATE" : "DEACTIVATE", "Supplier", supplierId);
    return s;
  });
}

// Only a supplier that was never used in a quotation or purchase order can be deleted.
export async function deleteSupplier(userId: number, supplierId: number) {
  const inUse = "This supplier is used in quotations or purchase orders. Deactivate it instead.";
  try {
    return await prisma.$transaction(async (tx) => {
      await assertRole(tx, userId, MANAGERS);
      await tx.supplier.findUniqueOrThrow({ where: { id: supplierId } });

      const [q, po] = await Promise.all([
        tx.quotation.count({ where: { supplierId } }),
        tx.purchaseOrder.count({ where: { supplierId } }),
      ]);
      if (q > 0 || po > 0) throw new Error(inUse);

      await tx.supplier.delete({ where: { id: supplierId } });
      await audit(tx, userId, "DELETE", "Supplier", supplierId);
      return { deleted: true };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003") throw new Error(inUse);
    throw e;
  }
}
