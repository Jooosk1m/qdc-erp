import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import RequisitionDetail from "@/components/requisitions/RequisitionDetail";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return <RequisitionDetail id={id} user={{ id: user.id, role: user.role }} />;
}
