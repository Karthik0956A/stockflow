import { jsonData, jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/request";
import { stockSetSchema, warehouseIdQuerySchema } from "@/lib/schemas";
import { listStock, setStock } from "@/server/inventory.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const query = warehouseIdQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return jsonData(await listStock(query));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const input = stockSetSchema.parse(await readJson(request));
    return jsonData(await setStock(input));
  } catch (error) {
    return jsonError(error);
  }
}
