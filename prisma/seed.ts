import "dotenv/config";
import { PrismaClient } from "./generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../lib/password";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  if ((await prisma.role.count()) > 0) {
    console.log("Already seeded. To start over: npx prisma migrate reset --force, then npx prisma db seed");
    return;
  }

  // ---------- roles ----------
  const roleNames = ["REQUESTOR", "DEPT_HEAD", "STOREKEEPER", "FINANCE", "PRESIDENT", "ADMIN"];
  await prisma.role.createMany({ data: roleNames.map((name) => ({ name })) });
  const roles = Object.fromEntries(
    (await prisma.role.findMany()).map((r) => [r.name, r.id])
  ) as Record<string, number>;

  // ---------- departments ----------
  const school = await prisma.department.create({ data: { code: "SCH", name: "School" } });
  const agri = await prisma.department.create({ data: { code: "AGRI", name: "Agriculture" } });

  // ---------- users (every password is "password123", for development only) ----------
  const passwordHash = hashPassword("password123");
  const makeUser = (email: string, fullName: string, role: string, departmentId?: number) =>
    prisma.user.create({
      data: { email, fullName, roleId: roles[role], departmentId: departmentId ?? null, passwordHash },
    });

  const admin = await makeUser("admin@cadiaci.test", "Admin User", "ADMIN");
  await makeUser("president@cadiaci.test", "President", "PRESIDENT");
  await makeUser("finance@cadiaci.test", "Finance Officer", "FINANCE");
  await makeUser("storekeeper@cadiaci.test", "Storekeeper", "STOREKEEPER");
  const headSchool = await makeUser("head.school@cadiaci.test", "School Department Head", "DEPT_HEAD", school.id);
  const headAgri = await makeUser("head.agri@cadiaci.test", "Agriculture Department Head", "DEPT_HEAD", agri.id);
  await makeUser("requestor.school@cadiaci.test", "School Instructor", "REQUESTOR", school.id);
  await makeUser("requestor.agri@cadiaci.test", "Farm Worker", "REQUESTOR", agri.id);

  await prisma.department.update({ where: { id: school.id }, data: { headUserId: headSchool.id } });
  await prisma.department.update({ where: { id: agri.id }, data: { headUserId: headAgri.id } });

  // ---------- locations ----------
  const schoolStore = await prisma.location.create({ data: { code: "SCH-STORE", name: "School Stockroom" } });
  const agriStore = await prisma.location.create({ data: { code: "AGRI-STORE", name: "Agriculture Storage" } });

  // ---------- categories and units ----------
  await prisma.category.createMany({
    data: [{ name: "Office Supplies" }, { name: "Farm Inputs" }, { name: "Tools" }, { name: "Cleaning" }],
  });
  await prisma.unit.createMany({
    data: [
      { name: "piece", abbreviation: "pc" },
      { name: "sack", abbreviation: "sk" },
      { name: "kilogram", abbreviation: "kg" },
      { name: "liter", abbreviation: "L" },
    ],
  });
  const cat = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.name, c.id]));
  const unit = Object.fromEntries((await prisma.unit.findMany()).map((u) => [u.name, u.id]));

  // ---------- items ----------
  const itemData = [
    { sku: "OFF-001", name: "Bond paper A4 (ream)", category: "Office Supplies", unit: "piece", rop: 10, rqty: 50 },
    { sku: "OFF-002", name: "Whiteboard marker", category: "Office Supplies", unit: "piece", rop: 20, rqty: 100 },
    { sku: "CLN-001", name: "Disinfectant", category: "Cleaning", unit: "liter", rop: 5, rqty: 20 },
    { sku: "FRM-001", name: "Organic fertilizer (50 kg sack)", category: "Farm Inputs", unit: "sack", rop: 5, rqty: 20 },
    { sku: "FRM-002", name: "Rice seeds", category: "Farm Inputs", unit: "kilogram", rop: 25, rqty: 100 },
    { sku: "TLS-001", name: "Shovel", category: "Tools", unit: "piece", rop: 3, rqty: 10 },
  ];
  for (const i of itemData) {
    await prisma.item.create({
      data: {
        sku: i.sku,
        name: i.name,
        categoryId: cat[i.category],
        unitId: unit[i.unit],
        reorderPoint: i.rop,
        reorderQty: i.rqty,
      },
    });
  }
  const item = Object.fromEntries((await prisma.item.findMany()).map((i) => [i.sku, i.id]));

  // ---------- opening stock (each one also gets an ADJUSTMENT transaction) ----------
  // OFF-002 and TLS-001 start BELOW their reorder points so you can test low-stock alerts.
  const opening = [
    { sku: "OFF-001", location: schoolStore.id, qty: 30 },
    { sku: "OFF-002", location: schoolStore.id, qty: 12 },
    { sku: "CLN-001", location: schoolStore.id, qty: 10 },
    { sku: "FRM-001", location: agriStore.id, qty: 8 },
    { sku: "FRM-002", location: agriStore.id, qty: 40 },
    { sku: "TLS-001", location: agriStore.id, qty: 2 },
  ];
  for (const o of opening) {
    await prisma.stock.create({ data: { itemId: item[o.sku], locationId: o.location, onHand: o.qty } });
    await prisma.inventoryTransaction.create({
      data: {
        itemId: item[o.sku],
        locationId: o.location,
        movementType: "ADJUSTMENT_IN",
        quantity: o.qty,
        performedById: admin.id,
        note: "Opening balance",
      },
    });
  }

  // ---------- monthly budgets for the current month ----------
  const now = new Date();
  await prisma.budget.createMany({
    data: [
      { departmentId: school.id, year: now.getFullYear(), month: now.getMonth() + 1, allocatedAmount: 20000 },
      { departmentId: agri.id, year: now.getFullYear(), month: now.getMonth() + 1, allocatedAmount: 50000 },
    ],
  });

  // ---------- settings ----------
  await prisma.setting.create({
    data: { key: "low_stock_alerts_enabled", value: "true", description: "Send alerts when stock reaches the reorder point" },
  });

  console.log("Seed complete. Log in emails end with @cadiaci.test, password: password123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());