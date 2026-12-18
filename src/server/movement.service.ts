import { prisma } from "@/lib/prisma";

export async function listMovements(filters: { warehouseId?: string; productId?: string }) {
  return prisma.inventoryMovement.findMany({
    where: {
      warehouseId: filters.warehouseId,
      productId: filters.productId,
    },
    include: {
      warehouse: { select: { id: true, code: true, name: true } },
      product: { select: { id: true, sku: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}
