import { prisma } from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { nextDocNumber } from "@/lib/doc-number";

import { assertRole, lockStock, audit, notifyUser, notifyRole, type Tx } from "./shared";
import { createShortageRepf, createLowStockRepf } from "./replenishment";

// ---------------------------------------------------------------
// 1. Requestor creates and submits the RF
// ---------------------------------------------------------------

export async function createRequisition(
  userId: number,
  input: {
    locationId: number;
    purpose: string;
    dateNeeded?: Date;
    items: { itemId: number; qty: number }[];
  }
) {
  if (input.items.length === 0) throw new Error("Add at least one item.");
  if (input.items.some((i) => !(i.qty > 0))) throw new Error("Every quantity must be above 0.");

  return prisma.$transaction(async (tx) => {
    const user = await assertRole(tx, userId, ["REQUESTOR", "ADMIN"]);
    if (!user.departmentId) throw new Error("This user has no department.");

    const rfNumber = await nextDocNumber(tx, "RF");
    const req = await tx.requisition.create({
      data: {
        rfNumber,
        requestedById: userId,
        departmentId: user.departmentId,
        locationId: input.locationId,
        purpose: input.purpose,
        dateNeeded: input.dateNeeded,
        items: { create: input.items.map((i) => ({ itemId: i.itemId, qtyRequested: i.qty })) },
      },
      include: { items: true },
    });

    await audit(tx, userId, "CREATE", "Requisition", req.id);
    return req;
  });
}

export async function submitRequisition(userId: number, requisitionId: number) {
  return prisma.$transaction(async (tx) => {
    const req = await tx.requisition.findUniqueOrThrow({
      where: { id: requisitionId },
      include: { items: true },
    });
    if (req.requestedById !== userId) throw new Error("This is not your requisition.");
    if (req.status !== "DRAFT" && req.status !== "RETURNED") {
      throw new Error("Only a draft or returned RF can be submitted.");
    }
    if (req.items.length === 0) throw new Error("Add at least one item.");

    const updated = await tx.requisition.update({
      where: { id: requisitionId },
      data: { status: "SUBMITTED", submittedAt: new Date(), returnReason: null },
    });
    await audit(tx, userId, "SUBMIT", "Requisition", requisitionId);
    return updated;
  });
}

// ---------------------------------------------------------------
// 2. Department head approves or returns it
// ---------------------------------------------------------------

async function loadForReview(tx: Tx, userId: number, requisitionId: number) {
  const head = await assertRole(tx, userId, ["DEPT_HEAD", "ADMIN"]);
  const req = await tx.requisition.findUniqueOrThrow({ where: { id: requisitionId } });
  if (req.status !== "SUBMITTED") throw new Error("This RF is not waiting for review.");
  if (head.role.name === "DEPT_HEAD" && head.departmentId !== req.departmentId) {
    throw new Error("This RF belongs to another department.");
  }
  return req;
}

export async function approveRequisition(userId: number, requisitionId: number) {
  return prisma.$transaction(async (tx) => {
    await loadForReview(tx, userId, requisitionId);
    const updated = await tx.requisition.update({
      where: { id: requisitionId },
      data: { status: "APPROVED", reviewedById: userId, reviewedAt: new Date() },
    });
    await audit(tx, userId, "APPROVE", "Requisition", requisitionId);
    return updated;
  });
}

export async function returnRequisition(userId: number, requisitionId: number, reason: string) {
  if (!reason.trim()) throw new Error("A reason is required.");

  return prisma.$transaction(async (tx) => {
    const req = await loadForReview(tx, userId, requisitionId);
    const updated = await tx.requisition.update({
      where: { id: requisitionId },
      data: {
        status: "RETURNED",
        returnReason: reason.trim(),
        reviewedById: userId,
        reviewedAt: new Date(),
      },
    });
    await notifyUser(tx, req.requestedById, "RF_RETURNED", `${req.rfNumber} was returned: ${reason.trim()}`, "Requisition", requisitionId);
    await audit(tx, userId, "RETURN", "Requisition", requisitionId);
    return updated;
  });
}

// ---------------------------------------------------------------
// 3. Storekeeper reserves stock (rules R2.1 to R2.3)
// ---------------------------------------------------------------

export async function reserveRequisition(userId: number, requisitionId: number) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "ADMIN"]);

    const req = await tx.requisition.findUniqueOrThrow({
      where: { id: requisitionId },
      include: { items: true },
    });
    if (req.status !== "APPROVED") throw new Error("Only an approved RF can be reserved.");

    let hasShortage = false;

    for (const line of req.items) {
      await lockStock(tx, line.itemId, req.locationId);

      const stock = await tx.stock.findUnique({
        where: { itemId_locationId: { itemId: line.itemId, locationId: req.locationId } },
      });

      const needed = line.qtyRequested.minus(line.qtyReserved);
      const available = stock ? stock.onHand.minus(stock.reserved) : new Prisma.Decimal(0);
      const toReserve = Prisma.Decimal.min(available, needed);

      if (stock && toReserve.gt(0)) {
        await tx.stock.update({
          where: { id: stock.id },
          data: { reserved: { increment: toReserve } },
        });
        await tx.requisitionItem.update({
          where: { id: line.id },
          data: { qtyReserved: { increment: toReserve } },
        });
        await tx.inventoryTransaction.create({
          data: {
            itemId: line.itemId,
            locationId: req.locationId,
            movementType: "RESERVE",
            quantity: toReserve,
            requisitionItemId: line.id,
            performedById: userId,
          },
        });
      }

      if (line.qtyReserved.plus(toReserve).lt(line.qtyRequested)) hasShortage = true;
    }

    const updated = await tx.requisition.update({
      where: { id: requisitionId },
      data: { status: hasShortage ? "PENDING" : "READY_TO_ISSUE" },
    });

    if (hasShortage) {
      await notifyUser(tx, req.requestedById, "RF_PENDING", `${req.rfNumber} is waiting for stock`, "Requisition", requisitionId);
      await createShortageRepf(tx, {
        requisitionId,
        departmentId: req.departmentId,
        createdById: userId,
        itemIds: req.items.map((l) => l.itemId),
      });
    }

    await audit(tx, userId, "RESERVE", "Requisition", requisitionId);
    return updated;
  });
}

// ---------------------------------------------------------------
// 4. Storekeeper prepares the IS/AR, requestor signs it (R2.4, R2.5)
// ---------------------------------------------------------------

export async function prepareIssuanceSlip(userId: number, requisitionId: number) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "ADMIN"]);

    const req = await tx.requisition.findUniqueOrThrow({
      where: { id: requisitionId },
      include: { items: true },
    });
    if (req.status !== "READY_TO_ISSUE" && req.status !== "PENDING") {
      throw new Error("This RF has nothing reserved to issue.");
    }

    const openSlip = await tx.issuanceSlip.findFirst({
      where: { requisitionId, status: "PREPARED" },
    });
    if (openSlip) throw new Error("There is already an unsigned issuance slip for this RF.");

    const lines = req.items
      .map((l) => ({ requisitionItemId: l.id, qtyIssued: l.qtyReserved.minus(l.qtyIssued) }))
      .filter((l) => l.qtyIssued.gt(0));
    if (lines.length === 0) throw new Error("Nothing reserved to issue.");

    const isNumber = await nextDocNumber(tx, "IS");
    const slip = await tx.issuanceSlip.create({
      data: { isNumber, requisitionId, issuedById: userId, items: { create: lines } },
      include: { items: true },
    });

    await audit(tx, userId, "PREPARE_IS", "IssuanceSlip", slip.id);
    return slip;
  });
}

// The requestor's signature is what deducts the stock.
export async function acknowledgeIssuance(userId: number, slipId: number) {
  return prisma.$transaction(async (tx) => {
    const slip = await tx.issuanceSlip.findUniqueOrThrow({
      where: { id: slipId },
      include: { requisition: true, items: { include: { requisitionItem: true } } },
    });
    if (slip.requisition.requestedById !== userId) throw new Error("Only the requestor can sign this slip.");
    if (slip.status !== "PREPARED") throw new Error("This slip is not waiting for a signature.");

    const locationId = slip.requisition.locationId;

    for (const line of slip.items) {
      const ri = line.requisitionItem;
      await lockStock(tx, ri.itemId, locationId);

      const stock = await tx.stock.findUniqueOrThrow({
        where: { itemId_locationId: { itemId: ri.itemId, locationId } },
      });

      // one UPDATE so the CHECK (reserved <= on_hand) is never broken
      await tx.stock.update({
        where: { id: stock.id },
        data: { onHand: { decrement: line.qtyIssued }, reserved: { decrement: line.qtyIssued } },
      });
      await tx.requisitionItem.update({
        where: { id: ri.id },
        data: { qtyIssued: { increment: line.qtyIssued } },
      });
      await tx.inventoryTransaction.create({
        data: {
          itemId: ri.itemId,
          locationId,
          movementType: "ISSUE",
          quantity: line.qtyIssued,
          issuanceSlipItemId: line.id,
          performedById: userId,
        },
      });

      // R2.6: reorder point check
      const after = await tx.stock.findUniqueOrThrow({
        where: { id: stock.id },
        include: { item: true },
      });
      if (after.onHand.lte(after.item.reorderPoint)) {
        await notifyRole(tx, "STOREKEEPER", "LOW_STOCK_ALERT", `${after.item.name} is at or below its reorder point`, "Item", after.itemId);
        await createLowStockRepf(tx, {
          itemId: after.itemId,
          departmentId: slip.requisition.departmentId,
          createdById: slip.issuedById,
        });
      }
    }

    await tx.issuanceSlip.update({
      where: { id: slipId },
      data: { status: "ACKNOWLEDGED", acknowledgedById: userId, acknowledgedAt: new Date() },
    });

    // R2.7: close the RF when everything has been issued
    const all = await tx.requisitionItem.findMany({ where: { requisitionId: slip.requisitionId } });
    if (all.every((i) => i.qtyIssued.gte(i.qtyRequested))) {
      await tx.requisition.update({
        where: { id: slip.requisitionId },
        data: { status: "CLOSED", closedAt: new Date() },
      });
    }

    await audit(tx, userId, "ACKNOWLEDGE_IS", "IssuanceSlip", slipId);
    return { slipId };
  });
}

// ---------------------------------------------------------------
// 5. Revise, void and cancel (rules R1.2, R1.3)
// ---------------------------------------------------------------

// R1.3: the requestor edits a DRAFT or RETURNED RF, then resubmits it.
export async function reviseRequisition(
  userId: number,
  requisitionId: number,
  input: { purpose?: string; dateNeeded?: Date | null; items?: { itemId: number; qty: number }[] }
) {
  if (input.items) {
    if (input.items.length === 0) throw new Error("Add at least one item.");
    if (input.items.some((i) => !(i.qty > 0))) throw new Error("Every quantity must be above 0.");
  }

  return prisma.$transaction(async (tx) => {
    const req = await tx.requisition.findUniqueOrThrow({ where: { id: requisitionId } });
    if (req.requestedById !== userId) throw new Error("This is not your requisition.");
    if (req.status !== "DRAFT" && req.status !== "RETURNED") {
      throw new Error("Only a draft or returned RF can be edited.");
    }

    if (input.items) {
      // nothing is reserved yet in these statuses, so the old lines can be replaced
      await tx.requisitionItem.deleteMany({ where: { requisitionId } });
      await tx.requisitionItem.createMany({
        data: input.items.map((i) => ({ requisitionId, itemId: i.itemId, qtyRequested: i.qty })),
      });
    }

    const updated = await tx.requisition.update({
      where: { id: requisitionId },
      data: {
        purpose: input.purpose ?? req.purpose,
        dateNeeded: input.dateNeeded === undefined ? req.dateNeeded : input.dateNeeded,
      },
      include: { items: true },
    });
    await audit(tx, userId, "REVISE", "Requisition", requisitionId);
    return updated;
  });
}

// An unsigned slip must be voided before the RF can be cancelled. Reservations stay.
export async function voidIssuanceSlip(userId: number, slipId: number) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "ADMIN"]);
    const slip = await tx.issuanceSlip.findUniqueOrThrow({ where: { id: slipId } });
    if (slip.status !== "PREPARED") throw new Error("Only an unsigned slip can be voided.");

    const updated = await tx.issuanceSlip.update({ where: { id: slipId }, data: { status: "VOID" } });
    await audit(tx, userId, "VOID_IS", "IssuanceSlip", slipId);
    return updated;
  });
}

const CANCELLABLE: string[] = ["DRAFT", "SUBMITTED", "APPROVED", "RETURNED", "PENDING", "READY_TO_ISSUE"];

// R1.2: cancelling releases whatever is reserved but not yet issued.
// Known limit: an open replenishment request created for this RF is left alone.
export async function cancelRequisition(userId: number, requisitionId: number) {
  return prisma.$transaction(async (tx) => {
    const user = await assertRole(tx, userId, ["REQUESTOR", "ADMIN"]);
    const req = await tx.requisition.findUniqueOrThrow({
      where: { id: requisitionId },
      include: { items: true },
    });
    if (user.role.name !== "ADMIN" && req.requestedById !== userId) {
      throw new Error("This is not your requisition.");
    }
    if (!CANCELLABLE.includes(req.status)) throw new Error("This RF can no longer be cancelled.");

    const openSlip = await tx.issuanceSlip.findFirst({ where: { requisitionId, status: "PREPARED" } });
    if (openSlip) throw new Error("Void the unsigned issuance slip first.");

    for (const line of req.items) {
      const toRelease = line.qtyReserved.minus(line.qtyIssued);
      if (toRelease.lte(0)) continue;

      await lockStock(tx, line.itemId, req.locationId);
      await tx.stock.update({
        where: { itemId_locationId: { itemId: line.itemId, locationId: req.locationId } },
        data: { reserved: { decrement: toRelease } },
      });
      await tx.requisitionItem.update({
        where: { id: line.id },
        data: { qtyReserved: line.qtyIssued },
      });
      await tx.inventoryTransaction.create({
        data: {
          itemId: line.itemId,
          locationId: req.locationId,
          movementType: "RELEASE",
          quantity: toRelease,
          requisitionItemId: line.id,
          performedById: userId,
        },
      });
    }

    const updated = await tx.requisition.update({
      where: { id: requisitionId },
      data: { status: "CANCELLED", closedAt: new Date() },
    });
    await audit(tx, userId, "CANCEL", "Requisition", requisitionId);
    return updated;
  });
}