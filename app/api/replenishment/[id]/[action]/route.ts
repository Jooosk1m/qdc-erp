import { z } from "zod";
import { actionRoute, readJson, id, qty, money, date } from "@/lib/api";
import { checkBudget, decideReplenishment, addQuotation, reopenReplenishment, createPurchaseOrder } from "@/lib/services/purchasing";

const decide = z.object({ decision: z.enum(["APPROVE", "HOLD"]), note: z.string().trim().max(255).optional() });
const quotation = z.object({
  supplierId: id,
  quoteDate: date,
  validUntil: date.optional(),
  prices: z.array(z.object({ itemId: id, unitPrice: money })).min(1).max(100),
});
const reopen = z.object({ newQuantities: z.array(z.object({ itemId: id, qty })).max(100).optional() });

export const POST = actionRoute({
  "check-budget":  { roles: ["FINANCE", "ADMIN"],                run: (u, rid) => checkBudget(u.id, rid) },
  decide:          { roles: ["PRESIDENT", "ADMIN"],              run: async (u, rid, req) => { const b = await readJson(req, decide); return decideReplenishment(u.id, rid, b.decision, b.note); } },
  "add-quotation": { roles: ["STOREKEEPER", "FINANCE", "ADMIN"], run: async (u, rid, req) => addQuotation(u.id, rid, await readJson(req, quotation)) },
  reopen:          { roles: ["STOREKEEPER", "FINANCE", "ADMIN"], run: async (u, rid, req) => reopenReplenishment(u.id, rid, (await readJson(req, reopen)).newQuantities) },
  "create-po":     { roles: ["STOREKEEPER", "FINANCE", "ADMIN"], run: (u, rid) => createPurchaseOrder(u.id, rid) },
});
