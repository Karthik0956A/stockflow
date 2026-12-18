import { afterAll, describe, expect, it } from "vitest";

const databaseReady = Boolean(
  process.env.TEST_DATABASE_URL && process.env.STOCKFLOW_TEST_DATABASE_SAFE === "true",
);
const integration = databaseReady ? describe : describe.skip;

async function runtime() {
  const [database, inventory, transfer, warehouse, product] = await Promise.all([
    import("@/lib/prisma"),
    import("@/server/inventory.service"),
    import("@/server/transfer.service"),
    import("@/server/warehouse.service"),
    import("@/server/product.service"),
  ]);
  return {
    prisma: database.prisma,
    ...inventory,
    ...transfer,
    ...warehouse,
    ...product,
  };
}

async function fixture(initialQuantity = 100) {
  const { createWarehouse, createProduct, setStock } = await runtime();
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const [source, destination] = await Promise.all([
    createWarehouse({ code: `TST-S-${suffix}`, name: "Test source", location: "Test" }),
    createWarehouse({ code: `TST-D-${suffix}`, name: "Test destination", location: "Test" }),
  ]);
  const product = await createProduct({ sku: `TST-${suffix}`, name: "Test item", reorderLevel: 5 });
  await setStock({ warehouseId: source.id, productId: product.id, quantity: initialQuantity });
  return { source, destination, product };
}

async function cleanup(ids: { sourceId: string; destinationId: string; productId: string }) {
  const { prisma } = await runtime();
  await prisma.$transaction(async (tx) => {
    await tx.inventoryMovement.deleteMany({
      where: { OR: [{ warehouseId: ids.sourceId }, { warehouseId: ids.destinationId }] },
    });
    await tx.stock.deleteMany({ where: { warehouseId: { in: [ids.sourceId, ids.destinationId] } } });
    await tx.transfer.deleteMany({
      where: { OR: [{ sourceId: ids.sourceId }, { destinationId: ids.sourceId }, { sourceId: ids.destinationId }, { destinationId: ids.destinationId }] },
    });
    await tx.product.delete({ where: { id: ids.productId } });
    await tx.warehouse.deleteMany({ where: { id: { in: [ids.sourceId, ids.destinationId] } } });
  });
}

integration("PostgreSQL transfer transaction invariants", () => {
  afterAll(async () => {
    if (databaseReady) {
      const { prisma } = await runtime();
      await prisma.$disconnect();
    }
  });

  it("moves all stock on completion once and records both ledger entries", async () => {
    const { prisma, createTransfer, changeTransferStatus } = await runtime();
    const data = await fixture(100);
    try {
      const transfer = await createTransfer({
        sourceId: data.source.id,
        destinationId: data.destination.id,
        items: [{ productId: data.product.id, quantity: 30 }],
      });
      await changeTransferStatus(transfer.id, "approve");
      await changeTransferStatus(transfer.id, "dispatch");
      await changeTransferStatus(transfer.id, "complete");
      const [source, destination, moves] = await Promise.all([
        prisma.stock.findUniqueOrThrow({ where: { warehouseId_productId: { warehouseId: data.source.id, productId: data.product.id } } }),
        prisma.stock.findUniqueOrThrow({ where: { warehouseId_productId: { warehouseId: data.destination.id, productId: data.product.id } } }),
        prisma.inventoryMovement.findMany({ where: { transferId: transfer.id } }),
      ]);
      expect(source).toMatchObject({ quantity: 70, reserved: 0 });
      expect(destination.quantity).toBe(30);
      expect(moves.map((item) => item.change).sort((a, b) => a - b)).toEqual([-30, 30]);
      await expect(changeTransferStatus(transfer.id, "complete")).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
      expect((await prisma.stock.findUniqueOrThrow({ where: { warehouseId_productId: { warehouseId: data.destination.id, productId: data.product.id } } })).quantity).toBe(30);
    } finally {
      await cleanup({ sourceId: data.source.id, destinationId: data.destination.id, productId: data.product.id });
    }
  });

  it("allows only one of two concurrent approvals for the same final units", async () => {
    const { prisma, createTransfer, changeTransferStatus } = await runtime();
    const data = await fixture(10);
    try {
      const requests = await Promise.all([1, 2].map(() => createTransfer({
        sourceId: data.source.id,
        destinationId: data.destination.id,
        items: [{ productId: data.product.id, quantity: 10 }],
      })));
      const results = await Promise.allSettled(requests.map((request) => changeTransferStatus(request.id, "approve")));
      expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
      expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
      const stock = await prisma.stock.findUniqueOrThrow({
        where: { warehouseId_productId: { warehouseId: data.source.id, productId: data.product.id } },
      });
      expect(stock.reserved).toBe(10);
    } finally {
      await cleanup({ sourceId: data.source.id, destinationId: data.destination.id, productId: data.product.id });
    }
  });

  it("does not partially reserve a multi-product transfer when a later item fails", async () => {
    const { prisma, createProduct, createTransfer, changeTransferStatus, setStock } = await runtime();
    const data = await fixture(20);
    const other = await createProduct({ sku: `${data.product.sku}-B`, name: "Second test item", reorderLevel: 0 });
    try {
      await setStock({ warehouseId: data.source.id, productId: other.id, quantity: 20 });
      const itemIds = [data.product.id, other.id].sort();
      const transfer = await createTransfer({
        sourceId: data.source.id,
        destinationId: data.destination.id,
        items: itemIds.map((productId) => ({ productId, quantity: 15 })),
      });
      await setStock({ warehouseId: data.source.id, productId: itemIds[1], quantity: 0 });
      await expect(changeTransferStatus(transfer.id, "approve")).rejects.toMatchObject({ code: "INSUFFICIENT_STOCK" });
      const rows = await prisma.stock.findMany({ where: { warehouseId: data.source.id, productId: { in: itemIds } } });
      expect(rows.every((row) => row.reserved === 0)).toBe(true);
      expect((await prisma.transfer.findUniqueOrThrow({ where: { id: transfer.id } })).status).toBe("PENDING");
    } finally {
      await prisma.inventoryMovement.deleteMany({ where: { productId: other.id } });
      await prisma.stock.deleteMany({ where: { productId: other.id } });
      await prisma.product.delete({ where: { id: other.id } });
      await cleanup({ sourceId: data.source.id, destinationId: data.destination.id, productId: data.product.id });
    }
  });

  it("refuses to set stock below its reserved quantity", async () => {
    const { createTransfer, changeTransferStatus, setStock } = await runtime();
    const data = await fixture(40);
    try {
      const transfer = await createTransfer({
        sourceId: data.source.id,
        destinationId: data.destination.id,
        items: [{ productId: data.product.id, quantity: 15 }],
      });
      await changeTransferStatus(transfer.id, "approve");
      await expect(setStock({ warehouseId: data.source.id, productId: data.product.id, quantity: 14 }))
        .rejects.toMatchObject({ code: "INSUFFICIENT_STOCK" });
    } finally {
      await cleanup({ sourceId: data.source.id, destinationId: data.destination.id, productId: data.product.id });
    }
  });

  it("releases the reservation when an approved transfer is cancelled", async () => {
    const { prisma, createTransfer, changeTransferStatus } = await runtime();
    const data = await fixture(40);
    try {
      const transfer = await createTransfer({
        sourceId: data.source.id,
        destinationId: data.destination.id,
        items: [{ productId: data.product.id, quantity: 15 }],
      });
      await changeTransferStatus(transfer.id, "approve");
      await changeTransferStatus(transfer.id, "cancel");
      const stock = await prisma.stock.findUniqueOrThrow({
        where: { warehouseId_productId: { warehouseId: data.source.id, productId: data.product.id } },
      });
      expect(stock).toMatchObject({ quantity: 40, reserved: 0 });
    } finally {
      await cleanup({ sourceId: data.source.id, destinationId: data.destination.id, productId: data.product.id });
    }
  });

  it("rejects a request exceeding available stock without reserving any units", async () => {
    const { prisma, createTransfer } = await runtime();
    const data = await fixture(70);
    try {
      await expect(createTransfer({
        sourceId: data.source.id,
        destinationId: data.destination.id,
        items: [{ productId: data.product.id, quantity: 500 }],
      })).rejects.toMatchObject({ code: "INSUFFICIENT_STOCK" });
      expect((await prisma.stock.findUniqueOrThrow({
        where: { warehouseId_productId: { warehouseId: data.source.id, productId: data.product.id } },
      })).reserved).toBe(0);
    } finally {
      await cleanup({ sourceId: data.source.id, destinationId: data.destination.id, productId: data.product.id });
    }
  });

  it("rejects a duplicate warehouse code", async () => {
    const { prisma, createWarehouse } = await runtime();
    const code = `TST-DUP-${Date.now()}`;
    const warehouse = await createWarehouse({ code, name: "First test warehouse", location: "Test" });
    try {
      await expect(createWarehouse({ code, name: "Second test warehouse", location: "Test" }))
        .rejects.toMatchObject({ code: "P2002" });
    } finally {
      await prisma.warehouse.delete({ where: { id: warehouse.id } });
    }
  });
});
