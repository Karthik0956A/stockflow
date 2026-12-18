import { AppError } from "@/lib/errors";

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new AppError("VALIDATION_ERROR", "Request body must be valid JSON");
    }
    throw error;
  }
}
