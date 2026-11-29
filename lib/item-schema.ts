import { z } from "zod";
import { id, money } from "@/lib/api";

export const itemSchema = z.object({
  sku: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2000).nullable().optional(),
  categoryId: id,
  unitId: id,
  reorderPoint: money,
  reorderQty: money,
});
