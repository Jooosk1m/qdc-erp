import { prisma } from "@/lib/prisma";
import { handle, requireUser } from "@/lib/api";

// roles and departments for the user form
export const GET = handle(async () => {
  await requireUser(["ADMIN"]);
  const [roles, departments] = await Promise.all([
    prisma.role.findMany({ select: { id: true, name: true }, orderBy: { id: "asc" } }),
    prisma.department.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return { roles, departments };
});
