import { jsonData, jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/request";
import { warehouseCreateSchema } from "@/lib/schemas";
import { createWarehouse, listWarehouses } from "@/server/warehouse.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return jsonData(await listWarehouses());
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = warehouseCreateSchema.parse(await readJson(request));
    return jsonData(await createWarehouse(input), 201);
  } catch (error) {
    return jsonError(error);
  }
}
