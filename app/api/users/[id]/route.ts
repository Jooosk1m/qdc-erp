import { handle, readJson, requireUser, paramId } from "@/lib/api";
import { userSchema } from "@/lib/user-schema";
import { updateUser, deleteUser } from "@/lib/services/users";

export const PATCH = handle(async (req, ctx) => {
  const u = await requireUser(["ADMIN"]);
  return updateUser(u.id, await paramId(ctx), await readJson(req, userSchema));
});

export const DELETE = handle(async (_req, ctx) => {
  const u = await requireUser(["ADMIN"]);
  return deleteUser(u.id, await paramId(ctx));
});
