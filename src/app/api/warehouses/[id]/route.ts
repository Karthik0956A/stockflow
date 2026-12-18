import { NextResponse } from "next/server";
import { jsonData, jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/request";
import { warehouseUpdateSchema } from "@/lib/schemas";
import { deleteWarehouse, getWarehouse, updateWarehouse } from "@/server/warehouse.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    return jsonData(await getWarehouse((await params).id));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const input = warehouseUpdateSchema.parse(await readJson(request));
    return jsonData(await updateWarehouse((await params).id, input));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    await deleteWarehouse((await params).id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
