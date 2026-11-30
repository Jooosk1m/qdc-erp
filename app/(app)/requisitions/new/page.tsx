import PageHeader from "@/components/PageHeader";
import RequisitionForm from "../../../../components/requisitions/RequisitionForm";

export default function Page() {
  return (
    <>
      <PageHeader title="New requisition" />
      <RequisitionForm />
    </>
  );
}
