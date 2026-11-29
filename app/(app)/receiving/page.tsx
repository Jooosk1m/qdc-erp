import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import ReceivingView from "./ReceivingView";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STOREKEEPER" && user.role !== "ADMIN") redirect("/");
  return (
    <Suspense fallback={<p className="text-ink-muted">Loading…</p>}>
      <ReceivingView />
    </Suspense>
  );
}
