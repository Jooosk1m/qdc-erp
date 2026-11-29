import { prisma } from "@/lib/prisma";
import { handle, requireUser } from "@/lib/api";
import { dashboardSummary } from "@/lib/services/queries";

export const GET = handle(async () => {
  const u = await requireUser();

  // Requestors and department heads only count their own scope; staff see everything.
  if (u.role === "REQUESTOR" || u.role === "DEPT_HEAD") {
    const where = u.role === "REQUESTOR" ? { requestedById: u.id } : { departmentId: u.departmentId ?? -1 };
    const byStatus = await prisma.requisition.groupBy({ by: ["status"], where, _count: { _all: true } });
    return { role: u.role, requisitionsByStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])) };
  }
  return { role: u.role, ...(await dashboardSummary()) };
});
