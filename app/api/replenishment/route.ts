import { z } from "zod";
import { handle, requireUser, STAFF } from "@/lib/api";
import { listReplenishmentRequests } from "@/lib/services/queries";

const status = z.enum(["OPEN", "APPROVED", "ON_HOLD", "ORDERED", "CLOSED"]).optional();

export const GET = handle(async (req) => {
  await requireUser(STAFF);
  const s = status.parse(new URL(req.url).searchParams.get("status") ?? undefined);
  return listReplenishmentRequests(s ? { status: s } : {});
});
