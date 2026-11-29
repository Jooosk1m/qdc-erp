import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/session";
import type { AuthUser, RoleName } from "@/lib/api";

// For server components/layouts. Returns null instead of throwing.
// Fresh DB read (once per request), so deactivated users are locked out.
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const userId = await getSessionUserId();
  if (!userId) return null;
  
  const u = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (!u || !u.isActive) return null;
  return { id: u.id, fullName: u.fullName, email: u.email, role: u.role.name as RoleName, departmentId: u.departmentId };
});
