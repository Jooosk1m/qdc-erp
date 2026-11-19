import "dotenv/config";
import { PrismaClient } from "./generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.product.deleteMany();

  await prisma.$executeRaw`
    ALTER SEQUENCE "Product_id_seq" RESTART WITH 1
  `;

  console.log("Products deleted and ID reset to 1");
}

main().finally(() => prisma.$disconnect());