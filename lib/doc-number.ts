import type { Prisma } from "@/prisma/generated/prisma/client";

type Tx = Prisma.TransactionClient;
export type DocType = "RF" | "IS" | "REP" | "PO" | "RR";

// Call this INSIDE a prisma.$transaction so the counter and the document
// are saved together. The upsert locks the sequence row, so two users
// can never receive the same number.
export async function nextDocNumber(tx: Tx, docType: DocType): Promise<string> {
  const year = new Date().getFullYear();

  const seq = await tx.documentSequence.upsert({
    where: { docType_year: { docType, year } },
    create: { docType, year, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });

  return `${docType}-${year}-${String(seq.lastNumber).padStart(4, "0")}`;
}