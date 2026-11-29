import { z } from "zod";
import { handle, readJson, requireUser, paramId, canSeeRequisition, HttpError, id, qty, date } from "@/lib/api";
import { getRequisition } from "@/lib/services/queries";
import { reviseRequisition } from "@/lib/services/requisition";

export const GET = handle(async (_req, ctx) => {
  const u = await requireUser();
  const r = await getRequisition(await paramId(ctx));
  // same 404 for "missing" and "not yours" so ids cannot be probed
  if (!r || !canSeeRequisition(u, r)) throw new HttpError(404, "Not found.");
  return r;
});

const reviseSchema = z.object({
  purpose: z.string().trim().min(1).max(2000).optional(),
  dateNeeded: date.nullable().optional(),
  items: z.array(z.object({ itemId: id, qty })).min(1).max(100).optional(),
});

export const PATCH = handle(async (req, ctx) => {
  const u = await requireUser(["REQUESTOR"]); // service also checks it is the owner
  return reviseRequisition(u.id, await paramId(ctx), await readJson(req, reviseSchema));
});
