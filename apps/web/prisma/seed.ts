import { PrismaClient } from "@prisma/client";
import { seedDemoWorkspace } from "../src/lib/demo-seed";

const datasourceUrl =
  process.env.STORAGE_DATABASE_URL ||
  process.env.STORAGE_DATABASE_URL_POOLED ||
  process.env.DATABASE_URL;

const prisma = new PrismaClient(datasourceUrl ? { datasourceUrl } : undefined);

async function main() {
  console.log("Seeding Candor PostgreSQL demo workspace (Acme Engineering)...");
  await seedDemoWorkspace(prisma, { reset: false });
  console.log("Seed complete! Interactive Demo ready (elena@acme.dev / candor123)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
