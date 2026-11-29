import { Prisma } from "@/prisma/generated/prisma/client";
import { nextDocNumber } from "@/lib/doc-number";
import { notifyRole, type Tx } from "./shared";

const ZERO = new Prisma.Decimal(0);

// R3.2: quantity of an item that is already on the way.
// = items on RepFs that are OPEN or APPROVED
// + outstanding quantity on POs that are SENT or PARTIALLY_RECEIVED
// (Counted per item across the whole school, not per location.)
export async function coveredQty(tx: Tx, itemId: number) {
  const open = await tx.replenishmentRequestItem.findMany({
    where: { itemId, replenishmentRequest: { status: { in: ["OPEN", "APPROVED"] } } },
    select: { qtyNeeded: true },
  });
  const onOrder = await tx.poItem.findMany({
    where: { itemId, purchaseOrder: { status: { in: ["SENT", "PARTIALLY_RECEIVED"] } } },
    select: { qtyOrdered: true, qtyReceived: true },
  });

  let total = ZERO;
  for (const r of open) total = total.plus(r.qtyNeeded);
  for (const p of onOrder) total = total.plus(p.qtyOrdered.minus(p.qtyReceived));
  return total;
}

// Unreserved quantity of an item across ALL pending requisitions.
async function totalShortage(tx: Tx, itemId: number) {
  const lines = await tx.requisitionItem.findMany({
    where: { itemId, requisition: { status: "PENDING" } },
    select: { qtyRequested: true, qtyReserved: true },
  });
  return lines.reduce((sum, l) => sum.plus(l.qtyRequested.minus(l.qtyReserved)), ZERO);
}

async function createRepf(
  tx: Tx,
  args: {
    type: "SHORTAGE" | "LOW_STOCK";
    requisitionId?: number;
    departmentId: number;
    createdById: number;
    lines: { itemId: number; qty: Prisma.Decimal }[];
  }
) {
  const repfNumber = await nextDocNumber(tx, "REP");
  const repf = await tx.replenishmentRequest.create({
    data: {
      repfNumber,
      type: args.type,
      requisitionId: args.requisitionId ?? null,
      departmentId: args.departmentId,
      createdById: args.createdById,
      items: { create: args.lines.map((l) => ({ itemId: l.itemId, qtyNeeded: l.qty })) },
    },
  });
  await notifyRole(tx, "FINANCE", "GENERAL", `${repfNumber} needs a budget check`, "ReplenishmentRequest", repf.id);
  return repf;
}

// Called when a requisition could not be fully reserved.
// The requisition must already be PENDING so it counts in totalShortage.
export async function createShortageRepf(
  tx: Tx,
  args: { requisitionId: number; departmentId: number; createdById: number; itemIds: number[] }
) {
  const lines: { itemId: number; qty: Prisma.Decimal }[] = [];

  for (const itemId of args.itemIds) {
    const gap = (await totalShortage(tx, itemId)).minus(await coveredQty(tx, itemId));
    if (gap.gt(0)) lines.push({ itemId, qty: gap });
  }
  if (lines.length === 0) return null; // everything is already covered

  return createRepf(tx, {
    type: "SHORTAGE",
    requisitionId: args.requisitionId,
    departmentId: args.departmentId,
    createdById: args.createdById,
    lines,
  });
}

// Called after an issue when stock is at or below the reorder point.
export async function createLowStockRepf(
  tx: Tx,
  args: { itemId: number; departmentId: number; createdById: number }
) {
  if ((await coveredQty(tx, args.itemId)).gt(0)) return null; // already on the way

  const item = await tx.item.findUniqueOrThrow({ where: { id: args.itemId } });
  const qty = item.reorderQty.gt(0) ? item.reorderQty : item.reorderPoint;
  if (qty.lte(0)) return null;

  return createRepf(tx, {
    type: "LOW_STOCK",
    departmentId: args.departmentId,
    createdById: args.createdById,
    lines: [{ itemId: args.itemId, qty }],
  });
}