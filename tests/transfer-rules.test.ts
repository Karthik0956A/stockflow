import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { transferCreateSchema } from "@/lib/schemas";
import { availableUnits, transferReference, transitionFor } from "@/server/transfer-rules";

describe("transfer lifecycle rules", () => {
  it.each([
    ["PENDING", "approve", "APPROVED"],
    ["PENDING", "reject", "REJECTED"],
    ["PENDING", "cancel", "CANCELLED"],
    ["APPROVED", "dispatch", "IN_TRANSIT"],
    ["APPROVED", "cancel", "CANCELLED"],
    ["IN_TRANSIT", "complete", "COMPLETED"],
  ] as const)("allows %s -> %s as %s", (status, action, nextStatus) => {
    expect(transitionFor(status, action).to).toBe(nextStatus);
  });

  it.each([
    ["PENDING", "complete"],
    ["COMPLETED", "cancel"],
    ["REJECTED", "approve"],
    ["CANCELLED", "dispatch"],
  ] as const)("rejects %s -> %s", (status, action) => {
    expect(() => transitionFor(status, action)).toThrowError(AppError);
  });
});

describe("stock availability and request validation", () => {
  it("calculates available units after reservation", () => {
    expect(availableUnits(100, 30)).toBe(70);
  });

  it("rejects corrupted stock invariants", () => {
    expect(() => availableUnits(10, 11)).toThrowError(AppError);
    expect(() => availableUnits(-1, 0)).toThrowError(AppError);
  });

  it("formats transfer references with a minimum four-digit sequence", () => {
    expect(transferReference(1)).toBe("TRF-0001");
    expect(transferReference(12000)).toBe("TRF-12000");
  });

  it("rejects same-source requests and duplicate products", () => {
    const sameWarehouse = transferCreateSchema.safeParse({
      sourceId: "wh-a",
      destinationId: "wh-a",
      items: [{ productId: "p1", quantity: 1 }],
    });
    const duplicates = transferCreateSchema.safeParse({
      sourceId: "wh-a",
      destinationId: "wh-b",
      items: [{ productId: "p1", quantity: 1 }, { productId: "p1", quantity: 2 }],
    });
    expect(sameWarehouse.success).toBe(false);
    expect(duplicates.success).toBe(false);
  });

  it.each([0, -1, 1.5])("rejects invalid transfer quantity %s", (quantity) => {
    const result = transferCreateSchema.safeParse({
      sourceId: "wh-a",
      destinationId: "wh-b",
      items: [{ productId: "p1", quantity }],
    });
    expect(result.success).toBe(false);
  });
});
