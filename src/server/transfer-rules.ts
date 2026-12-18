import { AppError } from "@/lib/errors";

export type TransferStatus =
  | "PENDING"
  | "APPROVED"
  | "IN_TRANSIT"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type TransferAction = "approve" | "reject" | "dispatch" | "complete" | "cancel";

const transitions: Record<TransferAction, { from: TransferStatus[]; to: TransferStatus }> = {
  approve: { from: ["PENDING"], to: "APPROVED" },
  reject: { from: ["PENDING"], to: "REJECTED" },
  dispatch: { from: ["APPROVED"], to: "IN_TRANSIT" },
  complete: { from: ["IN_TRANSIT"], to: "COMPLETED" },
  cancel: { from: ["PENDING", "APPROVED"], to: "CANCELLED" },
};

export function transitionFor(status: TransferStatus, action: TransferAction) {
  const transition = transitions[action];
  if (!transition.from.includes(status)) {
    throw new AppError("INVALID_TRANSITION", `Cannot ${action} a transfer in ${status} status`);
  }
  return { from: status, to: transition.to };
}

export function availableUnits(quantity: number, reserved: number) {
  if (quantity < 0 || reserved < 0 || reserved > quantity) {
    throw new AppError("INTERNAL_ERROR", "Stock invariant violated");
  }
  return quantity - reserved;
}

export function transferReference(number: number) {
  return `TRF-${String(number).padStart(4, "0")}`;
}
