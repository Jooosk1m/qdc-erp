import PageHeader from "@/components/PageHeader";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import ReplenishmentList from "../../../../components/purchasing/ReplenishmentList";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["STOREKEEPER", "FINANCE", "PRESIDENT", "ADMIN"].includes(user.role)) redirect("/");
  return (
    <>
      <PageHeader title="Replenishment" />
      <ReplenishmentList role={user.role} />
    </>
  );
}
