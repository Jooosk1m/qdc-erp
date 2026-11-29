import { handle, requireUser, paramId } from "@/lib/api";
import { markNotificationRead } from "@/lib/services/queries";

export const POST = handle(async (_req, ctx) => {
  const user = await requireUser();
  return markNotificationRead(user.id, await paramId(ctx)); // userId filter is inside the query
});
