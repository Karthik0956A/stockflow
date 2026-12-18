import { Prisma } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function listStock(filters: { warehouseId?: string; productId?: string }) {
  const rows = await prisma.stock.findMany({
    where: {
      warehouseId: filters.warehouseId,
      productId: filters.productId,
    },
    orderBy: [{ warehouse: { name: "asc" } }, { product: { name: "asc" } }],
    include: {
      warehouse: { select: { id: true, code: true, name: true } },
      product: { select: { id: true, sku: true, name: true, reorderLevel: true } },
    },
  });
  return rows.map((row) => ({ ...row, available: row.quantity - row.reserved }));
}

export async function setStock(input: {
  warehouseId: string;
  productId: string;
  quantity: number;
}) {
  try {
    return await prisma.$transaction(async (tx) => {
      const [warehouse, product] = await Promise.all([
        tx.warehouse.findUnique({ where: { id: input.warehouseId }, select: { id: true } }),
        tx.product.findUnique({ where: { id: input.productId }, select: { id: true } }),
      ]);
      if (!warehouse || !product) {
        throw new AppError("NOT_FOUND", "Warehouse or product not found");
      }

      const current = await tx.$queryRaw<{ quantity: number; reserved: number }[]>`
        SELECT "quantity", "reserved"
        FROM "Stock"
        WHERE "warehouseId" = ${input.warehouseId} AND "productId" = ${input.productId}
        FOR UPDATE
      `;
      const previousQuantity = current[0]?.quantity ?? 0;
      const reserved = current[0]?.reserved ?? 0;
      if (input.quantity < reserved) {
        throw new AppError("INSUFFICIENT_STOCK", `Quantity cannot be lower than ${reserved} reserved units`);
      }

      if (current.length === 0) {
        await tx.stock.create({
          data: {
            warehouseId: input.warehouseId,
            productId: input.productId,
            quantity: input.quantity,
          },
        });
      } else {
        const updated = await tx.$queryRaw<{ quantity: number; reserved: number }[]>`
          UPDATE "Stock"
          SET "quantity" = ${input.quantity}
          WHERE "warehouseId" = ${input.warehouseId}
            AND "productId" = ${input.productId}
            AND "reserved" <= ${input.quantity}
          RETURNING "quantity", "reserved"
        `;
        if (updated.length !== 1) {
          throw new AppError("INSUFFICIENT_STOCK", `Quantity cannot be lower than ${reserved} reserved units`);
        }
      }

      const change = input.quantity - previousQuantity;
      if (change !== 0) {
        await tx.inventoryMovement.create({
          data: {
            warehouseId: input.warehouseId,
            productId: input.productId,
            change,
            reason: "Manual stock adjustment",
          },
        });
      }
      return {
        warehouseId: input.warehouseId,
        productId: input.productId,
        quantity: input.quantity,
        reserved,
        available: input.quantity - reserved,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError("INVALID_TRANSITION", "Stock changed concurrently; refresh and try again");
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new AppError("INVALID_TRANSITION", "Stock changed concurrently; refresh and try again");
    }
    throw error;
  }
}
