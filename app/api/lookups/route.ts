import { prisma } from "@/lib/prisma";
import { handle, requireUser } from "@/lib/api";

// Dropdown data for forms. Any signed-in user.
export const GET = handle(async () => {
  await requireUser();
  const [items, locations, suppliers, categories, units] = await Promise.all([
    prisma.item.findMany({ where: { isActive: true }, include: { unit: true }, orderBy: { name: "asc" } }),
    prisma.location.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.unit.findMany({ orderBy: { name: "asc" } }),
  ]);
  return { items, locations, suppliers, categories, units };
});
