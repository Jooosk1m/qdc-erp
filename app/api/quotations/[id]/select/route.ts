import { handle, requireUser, paramId } from "@/lib/api";
import { selectQuotation } from "@/lib/services/purchasing";

export const POST = handle(async (_req, ctx) => {
  const u = await requireUser(["STOREKEEPER", "FINANCE", "ADMIN"]);
  return selectQuotation(u.id, await paramId(ctx));
});
