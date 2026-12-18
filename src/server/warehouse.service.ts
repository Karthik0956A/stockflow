import { Prisma } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function listWarehouses() {
  const warehouses = await prisma.warehouse.findMany({
    orderBy: { name: "asc" },
    include: { stock: { select: { quantity: true } } },
  });
  return warehouses.map(({ stock, ...warehouse }) => ({
    ...warehouse,
    productCount: stock.length,
    totalUnits: stock.reduce((total, row) => total + row.quantity, 0),
  }));
}

export async function createWarehouse(input: { code: string; name: string; location: string }) {
  return prisma.warehouse.create({
    data: { ...input, code: input.code.toUpperCase() },
  });
}

export async function getWarehouse(id: string) {
  const warehouse = await prisma.warehouse.findUnique({
    where: { id },
    include: {
      stock: {
        orderBy: { product: { name: "asc" } },
        include: { product: true },
      },
    },
  });
  if (!warehouse) throw new AppError("NOT_FOUND", "Warehouse not found");
  return {
    ...warehouse,
    stock: warehouse.stock.map((row) => ({
      ...row,
      available: row.quantity - row.reserved,
    })),
  };
}

export async function updateWarehouse(
  id: string,
  input: { name?: string; location?: string },
) {
  const exists = await prisma.warehouse.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw new AppError("NOT_FOUND", "Warehouse not found");
  return prisma.warehouse.update({ where: { id }, data: input });
}

export async function deleteWarehouse(id: string) {
  const warehouse = await prisma.warehouse.findUnique({
    where: { id },
    select: {
      id: true,
      _count: { select: { stock: true, outgoing: true, incoming: true } },
    },
  });
  if (!warehouse) throw new AppError("NOT_FOUND", "Warehouse not found");
  if (warehouse._count.stock > 0 || warehouse._count.outgoing > 0 || warehouse._count.incoming > 0) {
    throw new AppError("IN_USE", "Warehouse has stock rows or transfer history");
  }
  try {
    await prisma.warehouse.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw new AppError("IN_USE", "Warehouse has stock rows or transfer history");
    }
    throw error;
  }
}
