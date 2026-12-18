export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "DUPLICATE"
  | "INSUFFICIENT_STOCK"
  | "INVALID_TRANSITION"
  | "IN_USE"
  | "INTERNAL_ERROR";

const statusByCode: Record<AppErrorCode, number> = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  DUPLICATE: 409,
  INSUFFICIENT_STOCK: 409,
  INVALID_TRANSITION: 409,
  IN_USE: 409,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: AppErrorCode,
    message: string,
    readonly details: unknown[] = [],
  ) {
    super(message);
    this.name = "AppError";
    this.status = statusByCode[code];
  }
}

export function notFound(message = "The requested resource was not found"): never {
  throw new AppError("NOT_FOUND", message);
}
