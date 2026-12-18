import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Status } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL must be configured before seeding");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function main() {
  const [north, south] = await Promise.all([
    prisma.warehouse.upsert({
      where: { code: "WH-NORTH" },
      update: {},
      create: { code: "WH-NORTH", name: "North Hub", location: "Delhi" },
    }),
    prisma.warehouse.upsert({
      where: { code: "WH-SOUTH" },
      update: {},
      create: { code: "WH-SOUTH", name: "South Hub", location: "Bengaluru" },
    }),
  ]);
  const [cable, sensor, router] = await Promise.all([
    prisma.product.upsert({
      where: { sku: "CAB-001" },
      update: {},
      create: { sku: "CAB-001", name: "Industrial Cable", reorderLevel: 20 },
    }),
    prisma.product.upsert({
      where: { sku: "SNS-010" },
      update: {},
      create: { sku: "SNS-010", name: "Temperature Sensor", reorderLevel: 10 },
    }),
    prisma.product.upsert({
      where: { sku: "RTR-200" },
      update: {},
      create: { sku: "RTR-200", name: "Network Router", reorderLevel: 5 },
    }),
  ]);

  await Promise.all([
    prisma.stock.upsert({
      where: { warehouseId_productId: { warehouseId: north.id, productId: cable.id } },
      update: {},
      create: { warehouseId: north.id, productId: cable.id, quantity: 100 },
    }),
    prisma.stock.upsert({
      where: { warehouseId_productId: { warehouseId: north.id, productId: sensor.id } },
      update: {},
      create: { warehouseId: north.id, productId: sensor.id, quantity: 8 },
    }),
    prisma.stock.upsert({
      where: { warehouseId_productId: { warehouseId: north.id, productId: router.id } },
      update: {},
      create: { warehouseId: north.id, productId: router.id, quantity: 30 },
    }),
    prisma.stock.upsert({
      where: { warehouseId_productId: { warehouseId: south.id, productId: cable.id } },
      update: {},
      create: { warehouseId: south.id, productId: cable.id, quantity: 12 },
    }),
  ]);

  const existing = await prisma.transfer.findFirst({
    where: { note: "Seed transfer for the review flow" },
  });
  if (!existing) {
    const transfer = await prisma.transfer.create({
      data: {
        sourceId: north.id,
        destinationId: south.id,
        note: "Seed transfer for the review flow",
        status: Status.PENDING,
        items: { create: [{ productId: cable.id, quantity: 15 }] },
        history: { create: [{ toStatus: Status.PENDING, note: "Request created" }] },
      },
    });
    console.info(`Created sample transfer ${transfer.id}`);
  }
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
