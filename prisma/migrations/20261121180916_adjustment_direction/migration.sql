/*
  Warnings:

  - The values [ADJUSTMENT] on the enum `movement_type` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "movement_type_new" AS ENUM ('RECEIPT', 'RESERVE', 'RELEASE', 'ISSUE', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT');
ALTER TABLE "inventory_transactions" ALTER COLUMN "movement_type" TYPE "movement_type_new" USING ("movement_type"::text::"movement_type_new");
ALTER TYPE "movement_type" RENAME TO "movement_type_old";
ALTER TYPE "movement_type_new" RENAME TO "movement_type";
DROP TYPE "public"."movement_type_old";
COMMIT;
