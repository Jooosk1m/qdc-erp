import { z } from "zod";
import { actionRoute, readJson } from "@/lib/api";
import {
  submitRequisition, approveRequisition, returnRequisition,
  reserveRequisition, prepareIssuanceSlip, cancelRequisition,
} from "@/lib/services/requisition";

const reason = z.object({ reason: z.string().trim().min(1).max(255) });

export const POST = actionRoute({
  submit:             { roles: ["REQUESTOR"],                run: (u, id) => submitRequisition(u.id, id) },
  approve:            { roles: ["DEPT_HEAD", "ADMIN"],       run: (u, id) => approveRequisition(u.id, id) },
  return:             { roles: ["DEPT_HEAD", "ADMIN"],       run: async (u, id, req) => returnRequisition(u.id, id, (await readJson(req, reason)).reason) },
  reserve:            { roles: ["STOREKEEPER", "ADMIN"],     run: (u, id) => reserveRequisition(u.id, id) },
  "prepare-issuance": { roles: ["STOREKEEPER", "ADMIN"],     run: (u, id) => prepareIssuanceSlip(u.id, id) },
  cancel:             { roles: ["REQUESTOR", "ADMIN"],       run: (u, id) => cancelRequisition(u.id, id) },
});
