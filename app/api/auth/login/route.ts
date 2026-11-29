import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { handle, readJson, HttpError } from "@/lib/api";

const schema = z.object({ email: z.string().trim().toLowerCase().max(150), password: z.string().min(1).max(200) });

// TODO (before real users): rate-limit this route and equalise timing for unknown emails.
export const POST = handle(async (req) => {
  const { email, password } = await readJson(req, schema);
  const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });

  const ok = !!user && user.isActive && (await verifyPassword(password, user.passwordHash));
  if (!ok || !user) throw new HttpError(401, "Invalid email or password."); // same message for every failure

  await createSession(user.id);
  return { id: user.id, fullName: user.fullName, role: user.role.name, departmentId: user.departmentId };
});
