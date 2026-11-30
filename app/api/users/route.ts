import { prisma } from "@/lib/prisma";
import { handle, readJson, requireUser } from "@/lib/api";
import { createUserSchema } from "@/lib/user-schema";
import { createUser } from "@/lib/services/users";

export const GET = handle(async () => {
  await requireUser(["ADMIN"]);
  return prisma.user.findMany({
    select: {
      id: true, fullName: true, email: true, isActive: true, createdAt: true, // never passwordHash
      role: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
    },
    orderBy: [{ isActive: "desc" }, { fullName: "asc" }],
  });
});

export const POST = handle(async (req) => {
  const u = await requireUser(["ADMIN"]);
  return createUser(u.id, await readJson(req, createUserSchema));
});
