import { prisma } from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { nextDocNumber } from "@/lib/doc-number";
import { assertRole, audit, notifyRole, notifyUser, type Tx } from "./shared";

// R3.3: budget left for a department in the month of `at`.
// remaining = allocated - total of POs that were SENT (or later) this month.
export async function remainingBudget(tx: Tx, departmentId: number, at = new Date()) {
  const budget = await tx.budget.findUnique({
    where: {
      departmentId_year_month: { departmentId, year: at.getFullYear(), month: at.getMonth() + 1 },
    },
  });
  if (!budget) return null;

  const start = new Date(at.getFullYear(), at.getMonth(), 1);
  const end = new Date(at.getFullYear(), at.getMonth() + 1, 1);

  const agg = await tx.purchaseOrder.aggregate({
    _sum: { totalAmount: true },
    where: {
      replenishmentRequest: { departmentId },
      status: { in: ["SENT", "PARTIALLY_RECEIVED", "RECEIVED"] },
      orderDate: { gte: start, lt: end },
    },
  });

  const spent = agg._sum.totalAmount ?? new Prisma.Decimal(0);
  return { budget, remaining: budget.allocatedAmount.minus(spent) };
}

// ---------------------------------------------------------------
// Finance checks the budget
// ---------------------------------------------------------------
export async function checkBudget(userId: number, repfId: number) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["FINANCE", "ADMIN"]);

    const repf = await tx.replenishmentRequest.findUniqueOrThrow({ where: { id: repfId } });
    if (repf.status !== "OPEN") throw new Error("This request is not open.");

    const b = await remainingBudget(tx, repf.departmentId);
    if (!b) throw new Error("No budget is set for this department this month.");

    await tx.replenishmentRequest.update({
      where: { id: repfId },
      data: {
        budgetId: b.budget.id,
        remainingBudget: b.remaining,
        budgetCheckedById: userId,
        budgetCheckedAt: new Date(),
      },
    });

    await notifyRole(tx, "PRESIDENT", "GENERAL", `${repf.repfNumber} is ready for your decision`, "ReplenishmentRequest", repfId);
    await audit(tx, userId, "BUDGET_CHECK", "ReplenishmentRequest", repfId);
    return b.remaining;
  });
}

// ---------------------------------------------------------------
// President approves or holds it (R3.4)
// ---------------------------------------------------------------
export async function decideReplenishment(
  userId: number,
  repfId: number,
  decision: "APPROVE" | "HOLD",
  note?: string
) {
  if (decision === "HOLD" && !note?.trim()) throw new Error("A note is required when holding a request.");

  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["PRESIDENT", "ADMIN"]);

    const repf = await tx.replenishmentRequest.findUniqueOrThrow({
      where: { id: repfId },
      include: { requisition: true },
    });
    if (repf.status !== "OPEN") throw new Error("This request is not open.");
    if (!repf.budgetCheckedAt) throw new Error("Finance must check the budget first.");

    const updated = await tx.replenishmentRequest.update({
      where: { id: repfId },
      data: {
        status: decision === "APPROVE" ? "APPROVED" : "ON_HOLD",
        decidedById: userId,
        decidedAt: new Date(),
        decisionNote: note?.trim() ?? null,
      },
    });

    if (decision === "HOLD" && repf.requisition) {
      await notifyUser(tx, repf.requisition.requestedById, "REPLENISHMENT_ON_HOLD", `${repf.repfNumber} was put on hold: ${note!.trim()}`, "ReplenishmentRequest", repfId);
    }

    await audit(tx, userId, decision, "ReplenishmentRequest", repfId);
    return updated;
  });
}

// ---------------------------------------------------------------
// Quotations (R3.5)
// ---------------------------------------------------------------
export async function addQuotation(
  userId: number,
  repfId: number,
  input: {
    supplierId: number;
    quoteDate: Date;
    validUntil?: Date;
    prices: { itemId: number; unitPrice: number }[];
  }
) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "FINANCE", "ADMIN"]);

    const repf = await tx.replenishmentRequest.findUniqueOrThrow({
      where: { id: repfId },
      include: { items: true },
    });
    if (repf.status !== "APPROVED") throw new Error("Only an approved request can collect quotations.");

    let total = new Prisma.Decimal(0);
    const lines = repf.items.map((ri) => {
      const price = input.prices.find((p) => p.itemId === ri.itemId);
      if (!price || price.unitPrice < 0) throw new Error("Give a price for every item.");
      total = total.plus(ri.qtyNeeded.times(price.unitPrice));
      return { itemId: ri.itemId, qty: ri.qtyNeeded, unitPrice: price.unitPrice };
    });

    const quotation = await tx.quotation.create({
      data: {
        replenishmentRequestId: repfId,
        supplierId: input.supplierId,
        quoteDate: input.quoteDate,
        validUntil: input.validUntil,
        totalAmount: total,
        items: { create: lines },
      },
    });

    await audit(tx, userId, "ADD_QUOTATION", "Quotation", quotation.id);
    return quotation;
  });
}

export async function selectQuotation(userId: number, quotationId: number) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "FINANCE", "ADMIN"]);

    const q = await tx.quotation.findUniqueOrThrow({
      where: { id: quotationId },
      include: { replenishmentRequest: true },
    });
    if (q.replenishmentRequest.status !== "APPROVED") throw new Error("The request is not approved.");

    // unselect the others first (only one can be selected)
    await tx.quotation.updateMany({
      where: { replenishmentRequestId: q.replenishmentRequestId },
      data: { isSelected: false },
    });
    const selected = await tx.quotation.update({ where: { id: quotationId }, data: { isSelected: true } });

    await audit(tx, userId, "SELECT_QUOTATION", "Quotation", quotationId);
    return selected;
  });
}

// ---------------------------------------------------------------
// Purchase order (R3.6)
// ---------------------------------------------------------------
export async function createPurchaseOrder(userId: number, repfId: number) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "FINANCE", "ADMIN"]);

    const repf = await tx.replenishmentRequest.findUniqueOrThrow({
      where: { id: repfId },
      include: { quotations: { include: { items: true } } },
    });
    if (repf.status !== "APPROVED") throw new Error("The request is not approved.");

    const existing = await tx.purchaseOrder.findFirst({
      where: { replenishmentRequestId: repfId, status: { not: "CANCELLED" } },
    });
    if (existing) throw new Error("A purchase order already exists for this request.");

    const quotation = repf.quotations.find((q) => q.isSelected);
    if (!quotation) throw new Error("Select a supplier quotation first.");

    const b = await remainingBudget(tx, repf.departmentId);
    if (!b || quotation.totalAmount.gt(b.remaining)) throw new Error("Not enough budget left for this purchase.");

    const poNumber = await nextDocNumber(tx, "PO");
    const po = await tx.purchaseOrder.create({
      data: {
        poNumber,
        replenishmentRequestId: repfId,
        quotationId: quotation.id,
        supplierId: quotation.supplierId,
        createdById: userId,
        totalAmount: quotation.totalAmount,
        items: {
          create: quotation.items.map((i) => ({
            itemId: i.itemId,
            qtyOrdered: i.qty,
            unitPrice: i.unitPrice,
          })),
        },
      },
      include: { items: true },
    });

    await audit(tx, userId, "CREATE", "PurchaseOrder", po.id);
    return po;
  });
}

export async function sendPurchaseOrder(userId: number, poId: number, expectedDate?: Date) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "FINANCE", "ADMIN"]);

    const po = await tx.purchaseOrder.findUniqueOrThrow({ where: { id: poId } });
    if (po.status !== "DRAFT") throw new Error("Only a draft PO can be sent.");

    const updated = await tx.purchaseOrder.update({
      where: { id: poId },
      data: { status: "SENT", orderDate: new Date(), expectedDate },
    });
    await tx.replenishmentRequest.update({
      where: { id: po.replenishmentRequestId },
      data: { status: "ORDERED" },
    });

    await audit(tx, userId, "SEND", "PurchaseOrder", poId);
    return updated;
  });
}

// ---------------------------------------------------------------
// Cancel a PO and reopen a held request (rules R3.8, R3.9)
// ---------------------------------------------------------------

export async function cancelPurchaseOrder(userId: number, poId: number) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "FINANCE", "ADMIN"]);

    const po = await tx.purchaseOrder.findUniqueOrThrow({ where: { id: poId }, include: { items: true } });
    if (po.status !== "DRAFT" && po.status !== "SENT") throw new Error("This PO can no longer be cancelled.");
    if (po.items.some((i) => i.qtyReceived.gt(0))) throw new Error("Items were already received on this PO.");

    const updated = await tx.purchaseOrder.update({ where: { id: poId }, data: { status: "CANCELLED" } });
    // the request can get a new PO (budget is freed because cancelled POs are not counted)
    await tx.replenishmentRequest.update({
      where: { id: po.replenishmentRequestId },
      data: { status: "APPROVED" },
    });

    await audit(tx, userId, "CANCEL", "PurchaseOrder", poId);
    return updated;
  });
}

export async function reopenReplenishment(
  userId: number,
  repfId: number,
  newQuantities?: { itemId: number; qty: number }[]
) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, userId, ["STOREKEEPER", "FINANCE", "ADMIN"]);

    const repf = await tx.replenishmentRequest.findUniqueOrThrow({
      where: { id: repfId },
      include: { items: true },
    });
    if (repf.status !== "ON_HOLD") throw new Error("Only a request on hold can be reopened.");

    for (const q of newQuantities ?? []) {
      const line = repf.items.find((i) => i.itemId === q.itemId);
      if (!line || !(q.qty > 0)) throw new Error("Invalid quantity change.");
      await tx.replenishmentRequestItem.update({ where: { id: line.id }, data: { qtyNeeded: q.qty } });
    }

    // the budget check and the president's decision start again
    const updated = await tx.replenishmentRequest.update({
      where: { id: repfId },
      data: {
        status: "OPEN",
        budgetId: null,
        remainingBudget: null,
        budgetCheckedById: null,
        budgetCheckedAt: null,
        decidedById: null,
        decidedAt: null,
        decisionNote: null,
      },
    });

    await notifyRole(tx, "FINANCE", "GENERAL", `${repf.repfNumber} was reopened and needs a budget check`, "ReplenishmentRequest", repfId);
    await audit(tx, userId, "REOPEN", "ReplenishmentRequest", repfId);
    return updated;
  });
}