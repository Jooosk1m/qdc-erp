import PageHeader from "@/components/PageHeader";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import ItemsManager from "@/components/inventory/ItemsManager";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STOREKEEPER" && user.role !== "ADMIN") redirect("/inventory");
  return (
    <>
      <PageHeader title="Item catalog" />
      <ItemsManager />
    </>
  );
}
