import { prisma } from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { nextDocNumber } from "@/lib/doc-number";
import { assertRole, audit, lockStock, notifyUser, type Tx } from "./shared";

type DiscrepancyType = "DAMAGED" | "WRONG_ITEM" | "SHORT_DELIVERY" | "OTHER";

// R4.1 to R4.4
export async function receiveDelivery(
  userId: number,
  input: {
    purchaseOrderId: number;
    locationId: number;
    supplierDrNumber?: string;
    lines: {
      poItemId: number;
      qtyDelivered: number;
      qtyAccepted: number;
      discrepancy?: { type: DiscrepancyType; description?: string };
    }[];
  }
) {
  if (input.lines.length === 0) throw new Error("Add at least one line.");

  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "ADMIN"]);

    const po = await tx.purchaseOrder.findUniqueOrThrow({
      where: { id: input.purchaseOrderId },
      include: { items: true },
    });
    if (po.status !== "SENT" && po.status !== "PARTIALLY_RECEIVED") {
      throw new Error("This PO is not open for receiving.");
    }

    const rrNumber = await nextDocNumber(tx, "RR");
    const rr = await tx.receivingReport.create({
      data: {
        rrNumber,
        purchaseOrderId: po.id,
        locationId: input.locationId,
        supplierDrNumber: input.supplierDrNumber,
        receivedById: userId,
      },
    });

    const receivedItemIds = new Set<number>();

    for (const line of input.lines) {
      const poItem = po.items.find((i) => i.id === line.poItemId);
      if (!poItem) throw new Error("A line does not belong to this PO.");

      const delivered = new Prisma.Decimal(line.qtyDelivered);
      const accepted = new Prisma.Decimal(line.qtyAccepted);
      const rejected = delivered.minus(accepted);

      if (delivered.lte(0) || accepted.lt(0) || rejected.lt(0)) throw new Error("Invalid quantities.");
      if (poItem.qtyReceived.plus(accepted).gt(poItem.qtyOrdered)) {
        throw new Error("Accepted quantity is more than the outstanding quantity.");
      }
      if (rejected.gt(0) && !line.discrepancy) {
        throw new Error("Record a discrepancy for the rejected items.");
      }

      const rrItem = await tx.receivingReportItem.create({
        data: {
          receivingReportId: rr.id,
          poItemId: poItem.id,
          qtyDelivered: delivered,
          qtyAccepted: accepted,
          qtyRejected: rejected,
        },
      });

      if (line.discrepancy) {
        await tx.receivingDiscrepancy.create({
          data: {
            receivingReportItemId: rrItem.id,
            type: line.discrepancy.type,
            description: line.discrepancy.description,
            recordedById: userId,
          },
        });
      }

      // R4.2: only ACCEPTED items go into stock
      if (accepted.gt(0)) {
        const key = { itemId_locationId: { itemId: poItem.itemId, locationId: input.locationId } };
        await tx.stock.upsert({
          where: key,
          create: { itemId: poItem.itemId, locationId: input.locationId, onHand: 0 },
          update: {},
        });
        await lockStock(tx, poItem.itemId, input.locationId);
        await tx.stock.update({ where: key, data: { onHand: { increment: accepted } } });
        await tx.poItem.update({ where: { id: poItem.id }, data: { qtyReceived: { increment: accepted } } });
        await tx.inventoryTransaction.create({
          data: {
            itemId: poItem.itemId,
            locationId: input.locationId,
            movementType: "RECEIPT",
            quantity: accepted,
            receivingReportItemId: rrItem.id,
            performedById: userId,
          },
        });
        receivedItemIds.add(poItem.itemId);
      }
    }

    // R3.7: PO status
    const items = await tx.poItem.findMany({ where: { purchaseOrderId: po.id } });
    const done = items.every((i) => i.qtyReceived.gte(i.qtyOrdered));
    const anyReceived = items.some((i) => i.qtyReceived.gt(0));
    await tx.purchaseOrder.update({
      where: { id: po.id },
      data: { status: done ? "RECEIVED" : anyReceived ? "PARTIALLY_RECEIVED" : po.status },
    });
    if (done) {
      await tx.replenishmentRequest.update({
        where: { id: po.replenishmentRequestId },
        data: { status: "CLOSED" },
      });
    }

    // R4.4: give the new stock to waiting requisitions, oldest first
    for (const itemId of receivedItemIds) {
      await allocateToPending(tx, itemId, input.locationId, userId);
    }

    await audit(tx, userId, "RECEIVE", "ReceivingReport", rr.id);
    return rr;
  });
}

async function allocateToPending(tx: Tx, itemId: number, locationId: number, userId: number) {
  const lines = await tx.requisitionItem.findMany({
    where: { itemId, requisition: { status: "PENDING", locationId } },
    include: { requisition: true },
    orderBy: { requisition: { reviewedAt: "asc" } },
  });

  const touched = new Set<number>();

  for (const line of lines) {
    const stock = await tx.stock.findUnique({
      where: { itemId_locationId: { itemId, locationId } },
    });
    if (!stock) break;

    const available = stock.onHand.minus(stock.reserved);
    if (available.lte(0)) break;

    const shortage = line.qtyRequested.minus(line.qtyReserved);
    if (shortage.lte(0)) continue;

    const toReserve = Prisma.Decimal.min(available, shortage);

    await tx.stock.update({ where: { id: stock.id }, data: { reserved: { increment: toReserve } } });
    await tx.requisitionItem.update({ where: { id: line.id }, data: { qtyReserved: { increment: toReserve } } });
    await tx.inventoryTransaction.create({
      data: {
        itemId,
        locationId,
        movementType: "RESERVE",
        quantity: toReserve,
        requisitionItemId: line.id,
        performedById: userId,
        note: "Allocated from new delivery",
      },
    });
    touched.add(line.requisitionId);
  }

  // an RF is READY_TO_ISSUE when every item is fully reserved
  for (const requisitionId of touched) {
    const all = await tx.requisitionItem.findMany({ where: { requisitionId } });
    if (all.every((i) => i.qtyReserved.gte(i.qtyRequested))) {
      const req = await tx.requisition.update({
        where: { id: requisitionId },
        data: { status: "READY_TO_ISSUE" },
      });
      await notifyUser(tx, req.requestedById, "RF_READY_TO_ISSUE", `${req.rfNumber} is ready to issue`, "Requisition", requisitionId);
    }
  }
}