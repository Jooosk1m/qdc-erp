import PageHeader from "@/components/PageHeader";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import ReceivingView from "../../../components/receiving/ReceivingView";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STOREKEEPER" && user.role !== "ADMIN") redirect("/");
  return (
    <Suspense fallback={<p className="text-ink-muted">Loading…</p>}>
      <PageHeader title="Receiving" />
      <ReceivingView />
    </Suspense>
  );
}
