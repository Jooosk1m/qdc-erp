import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import StockTable from "@/components/inventory/StockTable";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // Stock is for staff roles (the API enforces this too).
  if (!["STOREKEEPER", "FINANCE", "PRESIDENT", "ADMIN"].includes(user.role)) redirect("/");
  return (
    <Suspense fallback={<p className="text-ink-muted">Loading…</p>}>
      <StockTable canAdjust={user.role === "STOREKEEPER" || user.role === "ADMIN"} />
    </Suspense>
  );
}
