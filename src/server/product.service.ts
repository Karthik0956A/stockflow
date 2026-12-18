import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function listProducts(search?: string) {
  return prisma.product.findMany({
    where: search
      ? {
          OR: [
            { sku: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { name: "asc" },
    include: {
      _count: { select: { stock: true } },
      stock: { select: { quantity: true, reserved: true } },
    },
  });
}

export async function createProduct(input: { sku: string; name: string; reorderLevel: number }) {
  return prisma.product.create({
    data: { ...input, sku: input.sku.toUpperCase() },
  });
}

export async function getProduct(id: string) {
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw new AppError("NOT_FOUND", "Product not found");
  return product;
}
