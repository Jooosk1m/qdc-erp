import { prisma } from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { assertRole, audit, lockStock, notifyRole } from "./shared";

// R2.8: manual correction (count, damage, loss). delta > 0 adds stock, delta < 0 removes it.
export async function adjustStock(
  userId: number,
  input: { itemId: number; locationId: number; delta: number; reason: string }
) {
  if (!input.reason.trim()) throw new Error("A reason is required.");
  if (!input.delta) throw new Error("The adjustment cannot be 0.");

  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "ADMIN"]);

    const key = { itemId_locationId: { itemId: input.itemId, locationId: input.locationId } };
    await tx.stock.upsert({
      where: key,
      create: { itemId: input.itemId, locationId: input.locationId, onHand: 0 },
      update: {},
    });
    await lockStock(tx, input.itemId, input.locationId);

    const stock = await tx.stock.findUniqueOrThrow({ where: key, include: { item: true } });
    const delta = new Prisma.Decimal(input.delta);
    const newOnHand = stock.onHand.plus(delta);

    // also blocks negative stock, because reserved is never below 0
    if (newOnHand.lt(stock.reserved)) {
      throw new Error("Cannot reduce stock below the reserved quantity.");
    }

    await tx.stock.update({ where: key, data: { onHand: newOnHand } });
    await tx.inventoryTransaction.create({
      data: {
        itemId: input.itemId,
        locationId: input.locationId,
        movementType: delta.gt(0) ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
        quantity: delta.abs(),
        performedById: userId,
        note: input.reason.trim(),
      },
    });

    if (delta.lt(0) && newOnHand.lte(stock.item.reorderPoint)) {
      await notifyRole(tx, "STOREKEEPER", "LOW_STOCK_ALERT", `${stock.item.name} is at or below its reorder point`, "Item", input.itemId);
    }

    await audit(tx, userId, "ADJUST", "Stock", stock.id);
    return { onHand: newOnHand };
  });
}