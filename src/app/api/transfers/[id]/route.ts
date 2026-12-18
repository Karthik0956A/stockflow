import { jsonData, jsonError } from "@/lib/api-response";
import { getTransfer } from "@/server/transfer.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    return jsonData(await getTransfer((await params).id));
  } catch (error) {
    return jsonError(error);
  }
}
