import { notFound } from "next/navigation";
import { EditRequisition } from "../../../../../components/requisitions/RequisitionForm";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return <EditRequisition id={id} />;
}
