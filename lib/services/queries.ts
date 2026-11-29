import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/prisma/generated/prisma/client";

// Read-only queries. These do NOT check who is asking: the API route must
// check the logged-in user's role before calling them.
// Prisma Decimals must be converted to strings/numbers before sending JSON.

export function listRequisitions(where: Prisma.RequisitionWhereInput = {}) {
  return prisma.requisition.findMany({
    where,
    include: {
      requestedBy: { select: { fullName: true } },
      department: true,
      items: { include: { item: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export function getRequisition(id: number) {
  return prisma.requisition.findUnique({
    where: { id },
    include: {
      requestedBy: { select: { fullName: true } },
      reviewedBy: { select: { fullName: true } },
      department: true,
      location: true,
      items: { include: { item: { include: { unit: true } } } },
      issuanceSlips: { include: { items: true } },
      replenishmentRequests: true,
    },
  });
}

// Requisitions waiting for the department head
export function pendingApprovals(departmentId?: number) {
  return listRequisitions({ status: "SUBMITTED", ...(departmentId ? { departmentId } : {}) });
}

export async function stockOverview(locationId?: number) {
  const rows = await prisma.stock.findMany({
    where: locationId ? { locationId } : {},
    include: { item: { include: { unit: true } }, location: true },
    orderBy: { itemId: "asc" },
  });
  return rows.map((s) => ({ ...s, available: s.onHand.minus(s.reserved) }));
}

// Items at or below their reorder point
export async function lowStockItems() {
  const rows = await prisma.stock.findMany({ include: { item: true, location: true } });
  return rows.filter((s) => s.onHand.lte(s.item.reorderPoint));
}

export function listReplenishmentRequests(where: Prisma.ReplenishmentRequestWhereInput = {}) {
  return prisma.replenishmentRequest.findMany({
    where,
    include: {
      items: { include: { item: true } },
      quotations: { include: { supplier: true, items: true } },
      requisition: { select: { rfNumber: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export function listPurchaseOrders(where: Prisma.PurchaseOrderWhereInput = {}) {
  return prisma.purchaseOrder.findMany({
    where,
    include: { supplier: true, items: { include: { item: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export function myNotifications(userId: number, unreadOnly = false) {
  return prisma.notification.findMany({
    where: { userId, ...(unreadOnly ? { isRead: false } : {}) },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export function markNotificationRead(userId: number, id: number) {
  // userId in the filter stops one user from touching another user's notifications
  return prisma.notification.updateMany({ where: { id, userId }, data: { isRead: true } });
}

export async function dashboardSummary() {
  const [byStatus, openRepf, openPo, lowStock] = await Promise.all([
    prisma.requisition.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.replenishmentRequest.count({ where: { status: { in: ["OPEN", "APPROVED"] } } }),
    prisma.purchaseOrder.count({ where: { status: { in: ["SENT", "PARTIALLY_RECEIVED"] } } }),
    lowStockItems(),
  ]);

  return {
    requisitionsByStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])),
    openReplenishmentRequests: openRepf,
    openPurchaseOrders: openPo,
    lowStockCount: lowStock.length,
  };
}