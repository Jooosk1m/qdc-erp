import { actionRoute, readJson } from "@/lib/api";
import { resetPasswordSchema } from "@/lib/user-schema";
import { resetPassword, setUserActive } from "@/lib/services/users";

export const POST = actionRoute({
  activate:           { roles: ["ADMIN"], run: (u, id) => setUserActive(u.id, id, true) },
  deactivate:         { roles: ["ADMIN"], run: (u, id) => setUserActive(u.id, id, false) },
  "reset-password":   { roles: ["ADMIN"], run: async (u, id, req) => resetPassword(u.id, id, (await readJson(req, resetPasswordSchema)).password) },
});
