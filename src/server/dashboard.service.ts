import { Status } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { transferReference } from "@/server/transfer-rules";

export async function getDashboard() {
  const [statusCounts, lowStockRows, recent, stockAggregate, warehouseCount, productCount] = await Promise.all([
    prisma.transfer.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.$queryRaw<{
      warehouseId: string;
      warehouseCode: string;
      warehouseName: string;
      productId: string;
      sku: string;
      productName: string;
      reorderLevel: number;
      quantity: number;
      reserved: number;
    }[]>`
      SELECT w."id" AS "warehouseId", w."code" AS "warehouseCode", w."name" AS "warehouseName",
             p."id" AS "productId", p."sku", p."name" AS "productName", p."reorderLevel",
             s."quantity", s."reserved"
      FROM "Stock" s
      JOIN "Warehouse" w ON w."id" = s."warehouseId"
      JOIN "Product" p ON p."id" = s."productId"
      WHERE s."quantity" - s."reserved" <= p."reorderLevel"
      ORDER BY (s."quantity" - s."reserved") ASC, p."name" ASC
      LIMIT 8
    `,
    prisma.transfer.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        source: { select: { name: true } },
        destination: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.stock.aggregate({ _sum: { quantity: true } }),
    prisma.warehouse.count(),
    prisma.product.count(),
  ]);
  const counts = Object.fromEntries(
    Object.values(Status).map((status) => [status, 0]),
  ) as Record<Status, number>;
  for (const item of statusCounts) counts[item.status] = item._count._all;
  const lowStock = lowStockRows.map((row) => ({
    warehouse: { id: row.warehouseId, code: row.warehouseCode, name: row.warehouseName },
    product: { id: row.productId, sku: row.sku, name: row.productName, reorderLevel: row.reorderLevel },
    quantity: row.quantity,
    reserved: row.reserved,
    available: row.quantity - row.reserved,
  }));
  return {
    counts,
    totals: {
      warehouses: warehouseCount,
      products: productCount,
      units: stockAggregate._sum.quantity ?? 0,
    },
    lowStock,
    recent: recent.map((row) => ({ ...row, reference: transferReference(row.number) })),
  };
}
