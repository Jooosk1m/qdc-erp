import { z } from "zod";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// empty string -> null, so clearing a field in the form clears it in the database
const optional = (max: number) =>
  z.string().trim().max(max).transform((v) => v || null).nullable().optional();

export const supplierSchema = z.object({
  name: z.string().trim().min(1, "Enter the supplier name.").max(150),
  contactPerson: optional(120),
  email: z
    .string()
    .trim()
    .max(150)
    .refine((v) => v === "" || EMAIL.test(v), "Enter a valid email address.")
    .transform((v) => v || null)
    .nullable()
    .optional(),
  phone: optional(40),
  address: optional(2000),
});
