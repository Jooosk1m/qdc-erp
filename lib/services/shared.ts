import type { Prisma } from "@/prisma/generated/prisma/client";

export type Tx = Prisma.TransactionClient;

export type NotifType =
  | "LOW_STOCK_ALERT"
  | "RF_RETURNED"
  | "RF_PENDING"
  | "RF_READY_TO_ISSUE"
  | "REPLENISHMENT_ON_HOLD"
  | "GENERAL";

export async function assertRole(tx: Tx, userId: number, allowed: string[]) {
  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    include: { role: true },
  });
  if (!user.isActive || !allowed.includes(user.role.name)) {
    throw new Error("You are not allowed to do this.");
  }
  return user;
}

// R0.4: lock the stock row so two people cannot take the same units at once.
export async function lockStock(tx: Tx, itemId: number, locationId: number) {
  await tx.$queryRaw`
    SELECT id FROM stock
    WHERE item_id = ${itemId} AND location_id = ${locationId}
    FOR UPDATE`;
}

export async function audit(
  tx: Tx,
  userId: number,
  action: string,
  entityType: string,
  entityId: number
) {
  await tx.auditLog.create({ data: { userId, action, entityType, entityId } });
}

export async function notifyUser(
  tx: Tx,
  userId: number,
  type: NotifType,
  message: string,
  entityType: string,
  entityId: number
) {
  await tx.notification.create({ data: { userId, type, message, entityType, entityId } });
}

export async function notifyRole(
  tx: Tx,
  roleName: string,
  type: NotifType,
  message: string,
  entityType: string,
  entityId: number
) {
  const users = await tx.user.findMany({
    where: { isActive: true, role: { name: roleName } },
    select: { id: true },
  });
  if (users.length > 0) {
    await tx.notification.createMany({
      data: users.map((u) => ({ userId: u.id, type, message, entityType, entityId })),
    });
  }
}