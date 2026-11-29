import { prisma } from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { assertRole, audit, type Tx } from "./shared";

const MANAGERS = ["STOREKEEPER", "ADMIN"];

export type ItemInput = {
  sku: string;
  name: string;
  description?: string | null;
  categoryId: number;
  unitId: number;
  reorderPoint: number;
  reorderQty: number;
};

async function assertSkuFree(tx: Tx, sku: string, exceptId?: number) {
  const clash = await tx.item.findUnique({ where: { sku } });
  if (clash && clash.id !== exceptId) throw new Error("That SKU is already used.");
}

async function assertRefs(tx: Tx, input: ItemInput) {
  if (!(await tx.category.findUnique({ where: { id: input.categoryId } }))) throw new Error("Unknown category.");
  if (!(await tx.unit.findUnique({ where: { id: input.unitId } }))) throw new Error("Unknown unit.");
}

export async function createItem(userId: number, input: ItemInput) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, MANAGERS);
    const sku = input.sku.trim();
    await assertSkuFree(tx, sku);
    await assertRefs(tx, input);

    const item = await tx.item.create({
      data: {
        sku,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        categoryId: input.categoryId,
        unitId: input.unitId,
        reorderPoint: input.reorderPoint,
        reorderQty: input.reorderQty,
      },
    });
    await audit(tx, userId, "CREATE", "Item", item.id);
    return item;
  });
}

export async function updateItem(userId: number, itemId: number, input: ItemInput) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, MANAGERS);
    const item = await tx.item.findUniqueOrThrow({ where: { id: itemId } });
    const sku = input.sku.trim();
    await assertSkuFree(tx, sku, itemId);
    await assertRefs(tx, input);

    // changing the unit after stock moved would change what the old numbers mean
    if (item.unitId !== input.unitId && (await tx.inventoryTransaction.count({ where: { itemId } })) > 0) {
      throw new Error("The unit cannot change after this item has stock movements.");
    }

    const updated = await tx.item.update({
      where: { id: itemId },
      data: {
        sku,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        categoryId: input.categoryId,
        unitId: input.unitId,
        reorderPoint: input.reorderPoint,
        reorderQty: input.reorderQty,
      },
    });
    await audit(tx, userId, "UPDATE", "Item", itemId);
    return updated;
  });
}

// Hidden from new requisitions and quotations; history stays.
export async function setItemActive(userId: number, itemId: number, active: boolean) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, MANAGERS);
    const updated = await tx.item.update({ where: { id: itemId }, data: { isActive: active } });
    await audit(tx, userId, active ? "ACTIVATE" : "DEACTIVATE", "Item", itemId);
    return updated;
  });
}

// Only an item that was never used anywhere can be deleted. Otherwise deactivate it.
export async function deleteItem(userId: number, itemId: number) {
  const inUse = "This item has history (stock, requisitions or orders). Deactivate it instead.";
  try {
    return await prisma.$transaction(async (tx) => {
      await assertRole(tx, userId, MANAGERS);
      await tx.item.findUniqueOrThrow({ where: { id: itemId } });

      const used = await Promise.all([
        tx.stock.count({ where: { itemId } }),
        tx.inventoryTransaction.count({ where: { itemId } }),
        tx.requisitionItem.count({ where: { itemId } }),
        tx.replenishmentRequestItem.count({ where: { itemId } }),
        tx.quotationItem.count({ where: { itemId } }),
        tx.poItem.count({ where: { itemId } }),
      ]);
      if (used.some((n) => n > 0)) throw new Error(inUse);

      await tx.item.delete({ where: { id: itemId } });
      await audit(tx, userId, "DELETE", "Item", itemId);
      return { deleted: true };
    });
  } catch (e) {
    // a foreign key we did not count above
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003") throw new Error(inUse);
    throw e;
  }
}

export async function createCategory(userId: number, name: string) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, MANAGERS);
    const n = name.trim();
    if (await tx.category.findUnique({ where: { name: n } })) throw new Error("That category already exists.");
    const c = await tx.category.create({ data: { name: n } });
    await audit(tx, userId, "CREATE", "Category", c.id);
    return c;
  });
}

export async function createUnit(userId: number, name: string, abbreviation: string) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, MANAGERS);
    const n = name.trim();
    if (await tx.unit.findUnique({ where: { name: n } })) throw new Error("That unit already exists.");
    const u = await tx.unit.create({ data: { name: n, abbreviation: abbreviation.trim() } });
    await audit(tx, userId, "CREATE", "Unit", u.id);
    return u;
  });
}
