import { prisma } from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { hashPassword } from "@/lib/password"; // if your export has another name, change this one line
import { assertRole, audit, type Tx } from "./shared";

const ADMIN = ["ADMIN"];
const NEEDS_DEPARTMENT = ["REQUESTOR", "DEPT_HEAD"];

// never select passwordHash in anything that is returned to the client
const SAFE = { id: true, fullName: true, email: true, isActive: true } as const;

export type UserInput = { fullName: string; email: string; roleId: number; departmentId?: number | null };

async function checkInput(tx: Tx, input: UserInput, exceptId?: number) {
  const email = input.email.trim().toLowerCase();
  const clash = await tx.user.findUnique({ where: { email } });
  if (clash && clash.id !== exceptId) throw new Error("That email is already used by another account.");

  const role = await tx.role.findUnique({ where: { id: input.roleId } });
  if (!role) throw new Error("Unknown role.");

  const departmentId = input.departmentId ?? null;
  if (departmentId !== null && !(await tx.department.findUnique({ where: { id: departmentId } }))) {
    throw new Error("Unknown department.");
  }
  if (NEEDS_DEPARTMENT.includes(role.name) && departmentId === null) {
    throw new Error("Choose a department for this role.");
  }
  return { email, role, departmentId };
}

function checkPassword(p: string) {
  if (p.length < 8) throw new Error("The password must be at least 8 characters.");
}

const otherActiveAdmins = (tx: Tx, exceptId: number) =>
  tx.user.count({ where: { isActive: true, role: { name: "ADMIN" }, id: { not: exceptId } } });

export async function createUser(adminId: number, input: UserInput & { password: string }) {
  checkPassword(input.password);
  const passwordHash = await hashPassword(input.password);

  return prisma.$transaction(async (tx) => {
    await assertRole(tx, adminId, ADMIN);
    const { email, role, departmentId } = await checkInput(tx, input);

    const user = await tx.user.create({
      data: { fullName: input.fullName.trim(), email, roleId: role.id, departmentId, passwordHash },
      select: SAFE,
    });
    await audit(tx, adminId, "CREATE", "User", user.id);
    return user;
  });
}

export async function updateUser(adminId: number, userId: number, input: UserInput) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, adminId, ADMIN);
    const target = await tx.user.findUniqueOrThrow({ where: { id: userId }, include: { role: true } });
    const { email, role, departmentId } = await checkInput(tx, input, userId);

    if (role.name !== "ADMIN" && target.role.name === "ADMIN") {
      if (userId === adminId) throw new Error("You cannot change your own role.");
      if (target.isActive && (await otherActiveAdmins(tx, userId)) === 0) {
        throw new Error("At least one active administrator is required.");
      }
    }

    const user = await tx.user.update({
      where: { id: userId },
      data: { fullName: input.fullName.trim(), email, roleId: role.id, departmentId },
      select: SAFE,
    });
    await audit(tx, adminId, "UPDATE", "User", userId);
    return user;
  });
}

export async function resetPassword(adminId: number, userId: number, newPassword: string) {
  checkPassword(newPassword);
  const passwordHash = await hashPassword(newPassword);

  return prisma.$transaction(async (tx) => {
    await assertRole(tx, adminId, ADMIN);
    await tx.user.findUniqueOrThrow({ where: { id: userId } });
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await audit(tx, adminId, "RESET_PASSWORD", "User", userId);
    return { ok: true };
  });
}

// "Remove" in daily use: the person can no longer sign in, history stays.
export async function setUserActive(adminId: number, userId: number, active: boolean) {
  return prisma.$transaction(async (tx) => {
    await assertRole(tx, adminId, ADMIN);
    const target = await tx.user.findUniqueOrThrow({ where: { id: userId }, include: { role: true } });

    if (!active) {
      if (userId === adminId) throw new Error("You cannot deactivate your own account.");
      if (target.role.name === "ADMIN" && target.isActive && (await otherActiveAdmins(tx, userId)) === 0) {
        throw new Error("At least one active administrator is required.");
      }
    }
    const user = await tx.user.update({ where: { id: userId }, data: { isActive: active }, select: SAFE });
    await audit(tx, adminId, active ? "ACTIVATE" : "DEACTIVATE", "User", userId);
    return user;
  });
}

// Only an account with no history at all can be deleted (every document points to its users).
export async function deleteUser(adminId: number, userId: number) {
  const inUse = "This account has activity in the system. Deactivate it instead.";
  try {
    return await prisma.$transaction(async (tx) => {
      await assertRole(tx, adminId, ADMIN);
      if (userId === adminId) throw new Error("You cannot delete your own account.");

      const target = await tx.user.findUniqueOrThrow({ where: { id: userId }, include: { role: true } });
      if (target.role.name === "ADMIN" && target.isActive && (await otherActiveAdmins(tx, userId)) === 0) {
        throw new Error("At least one active administrator is required.");
      }

      await tx.user.delete({ where: { id: userId } });
      await audit(tx, adminId, "DELETE", "User", userId);
      return { deleted: true };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003") throw new Error(inUse);
    throw e;
  }
}
