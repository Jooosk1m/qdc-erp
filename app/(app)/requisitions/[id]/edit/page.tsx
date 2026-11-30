import PageHeader from "@/components/PageHeader";
import { notFound } from "next/navigation";
import { EditRequisition } from "../../../../../components/requisitions/RequisitionForm";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return (
    <>
      <PageHeader title="Edit requisition" />
      <EditRequisition id={id} />
    </>
  );
}
