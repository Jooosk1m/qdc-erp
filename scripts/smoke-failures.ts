import "dotenv/config";
import { prisma } from "@/lib/prisma";
import {
  createRequisition,
  submitRequisition,
  approveRequisition,
  returnRequisition,
  reviseRequisition,
  reserveRequisition,
  prepareIssuanceSlip,
  voidIssuanceSlip,
  cancelRequisition,
} from "@/lib/services/requisition";
import {
  checkBudget,
  decideReplenishment,
  addQuotation,
  selectQuotation,
  createPurchaseOrder,
  sendPurchaseOrder,
  cancelPurchaseOrder,
  reopenReplenishment,
} from "@/lib/services/purchasing";
import { adjustStock } from "@/lib/services/inventory";
import { dashboardSummary } from "@/lib/services/queries";

const uid = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
const iid = async (sku: string) => (await prisma.item.findUniqueOrThrow({ where: { sku } })).id;
const stockOf = (sku: string) =>
  prisma.stock.findFirstOrThrow({ where: { item: { sku }, location: { code: "SCH-STORE" } } });

async function expectError(label: string, fn: () => Promise<unknown>) {
  try {
    await fn();
    console.log(`FAIL ${label}: no error was thrown`);
  } catch (e) {
    console.log(`ok   ${label}: ${(e as Error).message}`);
  }
}

async function main() {
  const requestor = await uid("requestor.school@cadiaci.test");
  const head = await uid("head.school@cadiaci.test");
  const headAgri = await uid("head.agri@cadiaci.test");
  const keeper = await uid("storekeeper@cadiaci.test");
  const finance = await uid("finance@cadiaci.test");
  const president = await uid("president@cadiaci.test");
  const location = (await prisma.location.findUniqueOrThrow({ where: { code: "SCH-STORE" } })).id;
  const paper = await iid("OFF-001");
  const markers = await iid("OFF-002");

  const newRf = async (itemId: number, qty: number) => {
    const rf = await createRequisition(requestor, { locationId: location, purpose: "Failure test", items: [{ itemId, qty }] });
    await submitRequisition(requestor, rf.id);
    return rf;
  };

  // 1) cancelling releases reserved stock
  console.log("--- 1) cancel after reserve");
  const rf1 = await newRf(paper, 5);
  await approveRequisition(head, rf1.id);
  await reserveRequisition(keeper, rf1.id);
  console.log("reserved after reserve:", `${(await stockOf("OFF-001")).reserved}`, "(expected 5)");
  await cancelRequisition(requestor, rf1.id);
  console.log("reserved after cancel:", `${(await stockOf("OFF-001")).reserved}`, "(expected 0)");

  // 2) return, revise, void slip, cancel
  console.log("--- 2) return, revise, void slip, cancel");
  const rf2 = await newRf(paper, 5);
  await returnRequisition(head, rf2.id, "Reduce the quantity");
  await reviseRequisition(requestor, rf2.id, { items: [{ itemId: paper, qty: 3 }] });
  await submitRequisition(requestor, rf2.id);
  await approveRequisition(head, rf2.id);
  await reserveRequisition(keeper, rf2.id);
  const slip = await prepareIssuanceSlip(keeper, rf2.id);
  await expectError("cannot cancel with an unsigned slip", () => cancelRequisition(requestor, rf2.id));
  await voidIssuanceSlip(keeper, slip.id);
  await cancelRequisition(requestor, rf2.id);
  console.log("reserved after cancel:", `${(await stockOf("OFF-001")).reserved}`, "(expected 0)");

  // 3) permissions
  console.log("--- 3) permissions");
  const rf3 = await newRf(paper, 1);
  await expectError("requestor cannot approve", () => approveRequisition(requestor, rf3.id));
  await expectError("other department head cannot approve", () => approveRequisition(headAgri, rf3.id));
  await cancelRequisition(requestor, rf3.id);

  // 4) over budget, then cancel PO
  console.log("--- 4) budget limit and PO cancel");
  const rf4 = await newRf(paper, 40); // stock is 30, shortage 10
  await approveRequisition(head, rf4.id);
  await reserveRequisition(keeper, rf4.id);
  const repf4 = await prisma.replenishmentRequest.findFirstOrThrow({ where: { requisitionId: rf4.id } });
  await checkBudget(finance, repf4.id);
  await decideReplenishment(president, repf4.id, "APPROVE");

  const supA = await prisma.supplier.upsert({ where: { name: "ABC Office Supply" }, create: { name: "ABC Office Supply" }, update: {} });
  const supB = await prisma.supplier.upsert({ where: { name: "XYZ Trading" }, create: { name: "XYZ Trading" }, update: {} });
  const quoteA = await addQuotation(keeper, repf4.id, { supplierId: supA.id, quoteDate: new Date(), prices: [{ itemId: paper, unitPrice: 5000 }] });
  await selectQuotation(keeper, quoteA.id);
  await expectError("PO over budget (10 x 5000 > 20000)", () => createPurchaseOrder(keeper, repf4.id));

  const quoteB = await addQuotation(keeper, repf4.id, { supplierId: supB.id, quoteDate: new Date(), prices: [{ itemId: paper, unitPrice: 100 }] });
  await selectQuotation(keeper, quoteB.id);
  const po = await createPurchaseOrder(keeper, repf4.id);
  await sendPurchaseOrder(keeper, po.id);
  await cancelPurchaseOrder(keeper, po.id);
  const po4 = await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: po.id } });
  const repf4Now = await prisma.replenishmentRequest.findUniqueOrThrow({ where: { id: repf4.id } });
  console.log(`PO ${po4.status} (expected CANCELLED), RepF ${repf4Now.status} (expected APPROVED)`);
  await expectError("cancel the same PO twice", () => cancelPurchaseOrder(keeper, po.id));
  await cancelRequisition(requestor, rf4.id);
  console.log("reserved after cancel:", `${(await stockOf("OFF-001")).reserved}`, "(expected 0)");

  // 5) hold and reopen
  console.log("--- 5) hold and reopen");
  const rf5 = await newRf(markers, 30); // stock 12, shortage 18
  await approveRequisition(head, rf5.id);
  await reserveRequisition(keeper, rf5.id);
  const repf5 = await prisma.replenishmentRequest.findFirstOrThrow({ where: { requisitionId: rf5.id } });
  await checkBudget(finance, repf5.id);
  await expectError("hold without a note", () => decideReplenishment(president, repf5.id, "HOLD", " "));
  await decideReplenishment(president, repf5.id, "HOLD", "Wait for next month");
  const held = await prisma.replenishmentRequest.findUniqueOrThrow({ where: { id: repf5.id } });
  const holdAlerts = await prisma.notification.count({ where: { type: "REPLENISHMENT_ON_HOLD" } });
  console.log(`RepF ${held.status} (expected ON_HOLD), hold notifications: ${holdAlerts} (expected 1)`);
  await reopenReplenishment(keeper, repf5.id);
  const reopened = await prisma.replenishmentRequest.findUniqueOrThrow({ where: { id: repf5.id } });
  console.log(`RepF ${reopened.status} (expected OPEN), budget check cleared: ${reopened.budgetCheckedAt === null}`);
  await cancelRequisition(requestor, rf5.id);

  // 6) manual adjustments
  console.log("--- 6) adjustments");
  await expectError("adjust below zero", () => adjustStock(keeper, { itemId: paper, locationId: location, delta: -31, reason: "Test" }));
  await expectError("adjust without a reason", () => adjustStock(keeper, { itemId: paper, locationId: location, delta: -1, reason: "" }));
  await adjustStock(keeper, { itemId: paper, locationId: location, delta: -10, reason: "Water damage" });
  await adjustStock(keeper, { itemId: paper, locationId: location, delta: 5, reason: "Recount" });
  console.log("on hand:", `${(await stockOf("OFF-001")).onHand}`, "(expected 25)");

  // 7) ledger integrity (rule R2.9)
  console.log("--- 7) ledger integrity");
  const sums = await prisma.inventoryTransaction.groupBy({
    by: ["itemId", "locationId", "movementType"],
    _sum: { quantity: true },
  });
  const stocks = await prisma.stock.findMany({ include: { item: true } });
  let bad = 0;
  for (const s of stocks) {
    const q = (t: string) =>
      Number(sums.find((x) => x.itemId === s.itemId && x.locationId === s.locationId && x.movementType === t)?._sum.quantity ?? 0);
    const onHand = q("RECEIPT") + q("ADJUSTMENT_IN") - q("ISSUE") - q("ADJUSTMENT_OUT");
    const reserved = q("RESERVE") - q("RELEASE") - q("ISSUE");
    if (onHand !== Number(s.onHand) || reserved !== Number(s.reserved)) {
      bad++;
      console.log(`MISMATCH ${s.item.sku}: stock ${s.onHand}/${s.reserved}, ledger ${onHand}/${reserved}`);
    }
  }
  console.log(bad === 0 ? "ok   ledger matches stock for every row" : `FAIL ${bad} rows do not match`);

  console.log("--- dashboard", JSON.stringify(await dashboardSummary()));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());