import { Prisma, Status } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type { TransferCreateInput } from "@/lib/schemas";
import { transferReference, transitionFor, type TransferAction, type TransferStatus } from "@/server/transfer-rules";

const transferIncludes = {
  source: { select: { id: true, code: true, name: true, location: true } },
  destination: { select: { id: true, code: true, name: true, location: true } },
  items: {
    include: { product: { select: { id: true, sku: true, name: true } } },
    orderBy: { product: { name: "asc" as const } },
  },
  history: { orderBy: { changedAt: "asc" as const } },
} satisfies Prisma.TransferInclude;

export async function createTransfer(input: TransferCreateInput) {
  const [source, destination] = await Promise.all([
    prisma.warehouse.findUnique({ where: { id: input.sourceId }, select: { id: true } }),
    prisma.warehouse.findUnique({ where: { id: input.destinationId }, select: { id: true } }),
  ]);
  if (!source || !destination) throw new AppError("NOT_FOUND", "Source or destination warehouse not found");

  const productIds = input.items.map((item) => item.productId);
  const [products, stockRows] = await Promise.all([
    prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true } }),
    prisma.stock.findMany({
      where: { warehouseId: input.sourceId, productId: { in: productIds } },
    }),
  ]);
  if (products.length !== input.items.length) throw new AppError("NOT_FOUND", "Product not found");
  const byProduct = new Map(stockRows.map((row) => [row.productId, row]));
  for (const item of input.items) {
    const stock = byProduct.get(item.productId);
    if (!stock || stock.quantity - stock.reserved < item.quantity) {
      throw new AppError(
        "INSUFFICIENT_STOCK",
        `Not enough available stock for product ${item.productId}`,
      );
    }
  }
  const transfer = await prisma.transfer.create({
    data: {
      sourceId: input.sourceId,
      destinationId: input.destinationId,
      note: input.note,
      items: { create: input.items.map((item) => ({ productId: item.productId, quantity: item.quantity })) },
      history: { create: { toStatus: Status.PENDING, note: input.note ?? "Request created" } },
    },
    include: transferIncludes,
  });
  return { ...transfer, reference: transferReference(transfer.number) };
}

function buildTransferWhere(filters: {
  status?: TransferStatus;
  warehouseId?: string;
  from?: string;
  to?: string;
  q?: string;
}): Prisma.TransferWhereInput {
  const where: Prisma.TransferWhereInput = {};
  if (filters.status) where.status = filters.status as Status;
  if (filters.warehouseId) {
    where.OR = [{ sourceId: filters.warehouseId }, { destinationId: filters.warehouseId }];
  }
  if (filters.from || filters.to) {
    where.createdAt = {
      gte: filters.from ? new Date(filters.from) : undefined,
      lte: filters.to ? new Date(filters.to) : undefined,
    };
  }
  if (filters.q) {
    const rawReference = filters.q.trim().toUpperCase().replace(/^TRF-/, "");
    const referenceNumber = /^\d+$/.test(rawReference) ? Number(rawReference) : undefined;
    const textSearch: Prisma.TransferWhereInput[] = [
      { note: { contains: filters.q, mode: "insensitive" } },
      { source: { OR: [{ code: { contains: filters.q, mode: "insensitive" } }, { name: { contains: filters.q, mode: "insensitive" } }] } },
      { destination: { OR: [{ code: { contains: filters.q, mode: "insensitive" } }, { name: { contains: filters.q, mode: "insensitive" } }] } },
    ];
    if (referenceNumber !== undefined) textSearch.push({ number: referenceNumber });
    const priorAnd = where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : [];
    where.AND = [...priorAnd, { OR: textSearch }];
  }
  return where;
}

export async function listTransfers(filters: {
  status?: TransferStatus;
  warehouseId?: string;
  from?: string;
  to?: string;
  q?: string;
  page: number;
  limit: number;
}) {
  if (filters.from && filters.to && new Date(filters.from) > new Date(filters.to)) {
    throw new AppError("VALIDATION_ERROR", "`from` must be earlier than or equal to `to`");
  }
  const where = buildTransferWhere(filters);
  const [rows, total] = await prisma.$transaction([
    prisma.transfer.findMany({
      where,
      include: {
        source: { select: { id: true, code: true, name: true } },
        destination: { select: { id: true, code: true, name: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.transfer.count({ where }),
  ]);
  return {
    rows: rows.map((row) => ({ ...row, reference: transferReference(row.number) })),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function exportTransfers(filters: {
  status?: TransferStatus;
  warehouseId?: string;
  from?: string;
  to?: string;
  q?: string;
}) {
  if (filters.from && filters.to && new Date(filters.from) > new Date(filters.to)) {
    throw new AppError("VALIDATION_ERROR", "`from` must be earlier than or equal to `to`");
  }
  const where = buildTransferWhere(filters);
  const total = await prisma.transfer.count({ where });
  if (total > 5000) {
    throw new AppError("VALIDATION_ERROR", "CSV export is limited to 5,000 transfer requests; narrow your filters");
  }
  return prisma.transfer.findMany({
    where,
    include: {
      source: { select: { code: true, name: true } },
      destination: { select: { code: true, name: true } },
      items: { include: { product: { select: { sku: true, name: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getTransfer(id: string) {
  const transfer = await prisma.transfer.findUnique({ where: { id }, include: transferIncludes });
  if (!transfer) throw new AppError("NOT_FOUND", "Transfer not found");
  return { ...transfer, reference: transferReference(transfer.number) };
}

export async function changeTransferStatus(
  id: string,
  action: TransferAction,
  note?: string,
) {
  return prisma.$transaction(async (tx) => {
    const transfer = await tx.transfer.findUnique({
      where: { id },
      include: { items: { orderBy: { productId: "asc" } } },
    });
    if (!transfer) throw new AppError("NOT_FOUND", "Transfer not found");
    const transition = transitionFor(transfer.status as TransferStatus, action);
    const changed = await tx.transfer.updateMany({
      where: { id, status: transition.from as Status },
      data: { status: transition.to as Status },
    });
    if (changed.count !== 1) {
      throw new AppError("INVALID_TRANSITION", "Transfer status changed; refresh and try again");
    }

    if (action === "approve") {
      for (const item of transfer.items) {
        const changedRows = await tx.$executeRaw`
          UPDATE "Stock"
          SET "reserved" = "reserved" + ${item.quantity}
          WHERE "warehouseId" = ${transfer.sourceId}
            AND "productId" = ${item.productId}
            AND "quantity" - "reserved" >= ${item.quantity}
        `;
        if (changedRows !== 1) {
          throw new AppError("INSUFFICIENT_STOCK", `Not enough available stock for product ${item.productId}`);
        }
      }
    }

    if (action === "cancel" && transfer.status === Status.APPROVED) {
      for (const item of transfer.items) {
        const changedRows = await tx.$executeRaw`
          UPDATE "Stock"
          SET "reserved" = "reserved" - ${item.quantity}
          WHERE "warehouseId" = ${transfer.sourceId}
            AND "productId" = ${item.productId}
            AND "reserved" >= ${item.quantity}
        `;
        if (changedRows !== 1) {
          throw new AppError("INVALID_TRANSITION", "Reservation could not be released; no changes were committed");
        }
      }
    }

    if (action === "complete") {
      const stockOperations = transfer.items.flatMap((item) => [
        { warehouseId: transfer.sourceId, productId: item.productId, kind: "out" as const, quantity: item.quantity },
        { warehouseId: transfer.destinationId, productId: item.productId, kind: "in" as const, quantity: item.quantity },
      ]).sort((a, b) => a.warehouseId.localeCompare(b.warehouseId) || a.productId.localeCompare(b.productId));
      for (const operation of stockOperations) {
        if (operation.kind === "out") {
          const changedRows = await tx.$executeRaw`
            UPDATE "Stock"
            SET "quantity" = "quantity" - ${operation.quantity},
                "reserved" = "reserved" - ${operation.quantity}
            WHERE "warehouseId" = ${operation.warehouseId}
              AND "productId" = ${operation.productId}
              AND "quantity" >= ${operation.quantity}
              AND "reserved" >= ${operation.quantity}
          `;
          if (changedRows !== 1) {
            throw new AppError("INSUFFICIENT_STOCK", `Reserved stock is no longer available for ${operation.productId}`);
          }
        } else {
          await tx.stock.upsert({
            where: {
              warehouseId_productId: {
                warehouseId: operation.warehouseId,
                productId: operation.productId,
              },
            },
            update: { quantity: { increment: operation.quantity } },
            create: {
              warehouseId: operation.warehouseId,
              productId: operation.productId,
              quantity: operation.quantity,
            },
          });
        }
      }
      for (const item of transfer.items) {
        await tx.inventoryMovement.createMany({
          data: [
            {
              warehouseId: transfer.sourceId,
              productId: item.productId,
              change: -item.quantity,
              reason: `Transfer ${transfer.number} completed`,
              transferId: transfer.id,
            },
            {
              warehouseId: transfer.destinationId,
              productId: item.productId,
              change: item.quantity,
              reason: `Transfer ${transfer.number} received`,
              transferId: transfer.id,
            },
          ],
        });
      }
    }

    await tx.statusHistory.create({
      data: {
        transferId: transfer.id,
        fromStatus: transition.from as Status,
        toStatus: transition.to as Status,
        note,
      },
    });
    return { id: transfer.id, number: transfer.number, status: transition.to };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15000 });
}
