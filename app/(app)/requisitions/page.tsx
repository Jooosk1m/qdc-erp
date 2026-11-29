import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import RequisitionList from "@/components/requisitions/RequisitionList";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <Suspense fallback={<p className="text-ink-muted">Loading…</p>}>
      <RequisitionList role={user.role} />
    </Suspense>
  );
}
