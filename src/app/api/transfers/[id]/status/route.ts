import { jsonData, jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/request";
import { statusActionSchema } from "@/lib/schemas";
import { changeTransferStatus } from "@/server/transfer.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const input = statusActionSchema.parse(await readJson(request));
    return jsonData(await changeTransferStatus((await params).id, input.action, input.note));
  } catch (error) {
    return jsonError(error);
  }
}
