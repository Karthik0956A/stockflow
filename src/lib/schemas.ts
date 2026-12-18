import { z } from "zod";

const id = z.string().trim().min(1);
const positiveInt = z.number().int().positive();
const nonnegativeInt = z.number().int().nonnegative();

export const warehouseCreateSchema = z.object({
  code: z.string().trim().min(2).max(24).regex(/^[A-Za-z0-9_-]+$/),
  name: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(120),
});

export const warehouseUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  location: z.string().trim().min(2).max(120).optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const productCreateSchema = z.object({
  sku: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/),
  name: z.string().trim().min(2).max(120),
  reorderLevel: nonnegativeInt.default(10),
});

export const productListQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
});

export const stockSetSchema = z.object({
  warehouseId: id,
  productId: id,
  quantity: nonnegativeInt,
});

export const transferCreateSchema = z.object({
  sourceId: id,
  destinationId: id,
  items: z.array(z.object({ productId: id, quantity: positiveInt })).min(1),
  note: z.string().trim().max(500).optional(),
}).superRefine((value, context) => {
  if (value.sourceId === value.destinationId) {
    context.addIssue({ code: "custom", path: ["destinationId"], message: "Source and destination must differ" });
  }
  const productIds = value.items.map((item) => item.productId);
  if (new Set(productIds).size !== productIds.length) {
    context.addIssue({ code: "custom", path: ["items"], message: "A product may appear only once per transfer" });
  }
});

export const statusActionSchema = z.object({
  action: z.enum(["approve", "reject", "dispatch", "complete", "cancel"]),
  note: z.string().trim().max(500).optional(),
});

export const transferListQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "IN_TRANSIT", "COMPLETED", "REJECTED", "CANCELLED"]).optional(),
  warehouseId: id.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const warehouseIdQuerySchema = z.object({ warehouseId: id.optional(), productId: id.optional() });

export type TransferCreateInput = z.infer<typeof transferCreateSchema>;
