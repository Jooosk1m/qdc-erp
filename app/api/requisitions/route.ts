import { z } from "zod";
import { handle, readJson, requireUser, id, qty, date } from "@/lib/api";
import { createRequisition } from "@/lib/services/requisition";
import { listRequisitions } from "@/lib/services/queries";

export const GET = handle(async () => {
  const u = await requireUser();
  // requestors see their own, department heads see their department, everyone else sees all
  const where =
    u.role === "REQUESTOR" ? { requestedById: u.id }
    : u.role === "DEPT_HEAD" ? { departmentId: u.departmentId ?? -1 }
    : {};
  return listRequisitions(where);
});

const createSchema = z.object({
  locationId: id,
  purpose: z.string().trim().min(1).max(2000),
  dateNeeded: date.optional(),
  items: z.array(z.object({ itemId: id, qty })).min(1).max(100),
});

export const POST = handle(async (req) => {
  const u = await requireUser(["REQUESTOR", "ADMIN"]);
  return createRequisition(u.id, await readJson(req, createSchema));
});
