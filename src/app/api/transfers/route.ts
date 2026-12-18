import { jsonData, jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/request";
import { transferCreateSchema, transferListQuerySchema } from "@/lib/schemas";
import { createTransfer, listTransfers } from "@/server/transfer.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const query = transferListQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    const result = await listTransfers(query);
    return jsonData(result);
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = transferCreateSchema.parse(await readJson(request));
    return jsonData(await createTransfer(input), 201);
  } catch (error) {
    return jsonError(error);
  }
}
