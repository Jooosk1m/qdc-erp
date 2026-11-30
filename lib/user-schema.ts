import { z } from "zod";
import { id } from "@/lib/api";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const password = z.string().min(8, "At least 8 characters.").max(100);

export const userSchema = z.object({
  fullName: z.string().trim().min(1, "Enter the full name.").max(120),
  email: z.string().trim().toLowerCase().max(150).regex(EMAIL, "Enter a valid email address."),
  roleId: id,
  departmentId: id.nullable().optional(),
});

export const createUserSchema = userSchema.extend({ password });
export const resetPasswordSchema = z.object({ password });
