import { jsonData, jsonError } from "@/lib/api-response";
import { warehouseIdQuerySchema } from "@/lib/schemas";
import { listMovements } from "@/server/movement.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const query = warehouseIdQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return jsonData(await listMovements(query));
  } catch (error) {
    return jsonError(error);
  }
}
