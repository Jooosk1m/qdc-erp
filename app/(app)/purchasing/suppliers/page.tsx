import PageHeader from "@/components/PageHeader";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import SuppliersManager from "@/components/suppliers/SuppliersManager";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["STOREKEEPER", "FINANCE", "PRESIDENT", "ADMIN"].includes(user.role)) redirect("/");
  // the president can look but not change (the API enforces this too)
  return (
    <>
      <PageHeader title="Suppliers" />
      <SuppliersManager canManage={user.role !== "PRESIDENT"} />
    </>
  );
}
