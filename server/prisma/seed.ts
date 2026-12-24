import { prisma } from "../src/shared/database";
import { seedDemoOrganization } from "../src/shared/database/seed";

seedDemoOrganization()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
