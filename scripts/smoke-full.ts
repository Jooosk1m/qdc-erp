import "dotenv/config";
import { prisma } from "@/lib/prisma";
import {
  createRequisition,
  submitRequisition,
  approveRequisition,
  reserveRequisition,
  prepareIssuanceSlip,
  acknowledgeIssuance,
} from "@/lib/services/requisition";
import {
  checkBudget,
  decideReplenishment,
  addQuotation,
  selectQuotation,
  createPurchaseOrder,
  sendPurchaseOrder,
} from "@/lib/services/purchasing";
import { receiveDelivery } from "@/lib/services/receiving";

const uid = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
const iid = async (sku: string) => (await prisma.item.findUniqueOrThrow({ where: { sku } })).id;

async function show(label: string, rfId: number) {
  const rf = await prisma.requisition.findUniqueOrThrow({
    where: { id: rfId },
    include: { items: { include: { item: true } } },
  });
  const m = rf.items.find((i) => i.item.sku === "OFF-002")!;
  const st = await prisma.stock.findFirstOrThrow({ where: { itemId: m.itemId, location: { code: "SCH-STORE" } } });
  console.log(
    `${label}: RF ${rf.status} | markers reserved ${m.qtyReserved}, issued ${m.qtyIssued} of ${m.qtyRequested} | stock on hand ${st.onHand}, reserved ${st.reserved}`
  );
}

async function main() {
  const requestor = await uid("requestor.school@cadiaci.test");
  const head = await uid("head.school@cadiaci.test");
  const keeper = await uid("storekeeper@cadiaci.test");
  const finance = await uid("finance@cadiaci.test");
  const president = await uid("president@cadiaci.test");
  const location = (await prisma.location.findUniqueOrThrow({ where: { code: "SCH-STORE" } })).id;
  const markers = await iid("OFF-002");

  // --- requisition with a shortage ---
  const rf = await createRequisition(requestor, {
    locationId: location,
    purpose: "Full smoke test",
    items: [
      { itemId: await iid("OFF-001"), qty: 5 },
      { itemId: markers, qty: 20 },
    ],
  });
  await submitRequisition(requestor, rf.id);
  await approveRequisition(head, rf.id);
  await reserveRequisition(keeper, rf.id);
  const slip1 = await prepareIssuanceSlip(keeper, rf.id);
  await acknowledgeIssuance(requestor, slip1.id);
  await show("1) after first issue", rf.id);

  // --- replenishment request must exist for the 8 missing markers ---
  const repf = await prisma.replenishmentRequest.findFirstOrThrow({
    where: { requisitionId: rf.id },
    include: { items: true },
  });
  console.log(`2) ${repf.repfNumber} (${repf.type}) needs`, repf.items.map((i) => `${i.qtyNeeded}`).join(", "), "markers");

  // --- budget, decision, quotations, PO ---
  const remaining = await checkBudget(finance, repf.id);
  console.log("3) budget remaining:", `${remaining}`);
  await decideReplenishment(president, repf.id, "APPROVE");

  const supA = await prisma.supplier.upsert({ where: { name: "ABC Office Supply" }, create: { name: "ABC Office Supply" }, update: {} });
  const supB = await prisma.supplier.upsert({ where: { name: "XYZ Trading" }, create: { name: "XYZ Trading" }, update: {} });
  await addQuotation(keeper, repf.id, { supplierId: supA.id, quoteDate: new Date(), prices: [{ itemId: markers, unitPrice: 25 }] });
  const quoteB = await addQuotation(keeper, repf.id, { supplierId: supB.id, quoteDate: new Date(), prices: [{ itemId: markers, unitPrice: 22.5 }] });
  await selectQuotation(keeper, quoteB.id);
  const po = await createPurchaseOrder(keeper, repf.id);
  await sendPurchaseOrder(keeper, po.id);
  console.log(`4) ${po.poNumber} sent, total ${po.totalAmount}`);

  // --- first delivery: 8 delivered, 6 accepted, 2 damaged ---
  const poItem = po.items[0];
  await receiveDelivery(keeper, {
    purchaseOrderId: po.id,
    locationId: location,
    supplierDrNumber: "DR-1001",
    lines: [{ poItemId: poItem.id, qtyDelivered: 8, qtyAccepted: 6, discrepancy: { type: "DAMAGED", description: "2 boxes crushed" } }],
  });
  await show("5) after delivery 1 (6 accepted)", rf.id);

  // --- replacement delivery: 2 more ---
  await receiveDelivery(keeper, {
    purchaseOrderId: po.id,
    locationId: location,
    supplierDrNumber: "DR-1002",
    lines: [{ poItemId: poItem.id, qtyDelivered: 2, qtyAccepted: 2 }],
  });
  await show("6) after delivery 2 (replacement)", rf.id);

  // --- final issue ---
  const slip2 = await prepareIssuanceSlip(keeper, rf.id);
  await acknowledgeIssuance(requestor, slip2.id);
  await show("7) after final issue", rf.id);

  const poNow = await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: po.id } });
  const repfNow = await prisma.replenishmentRequest.findUniqueOrThrow({ where: { id: repf.id } });
  console.log(`PO status: ${poNow.status} | RepF status: ${repfNow.status}`);

  const lowStock = await prisma.replenishmentRequest.count({ where: { type: "LOW_STOCK" } });
  console.log("LOW_STOCK requests created:", lowStock, "(expected 1, because markers are at 0 again)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());