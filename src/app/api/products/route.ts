import { jsonData, jsonError } from "@/lib/api-response";
import { readJson } from "@/lib/request";
import { productCreateSchema, productListQuerySchema } from "@/lib/schemas";
import { createProduct, listProducts } from "@/server/product.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const query = productListQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return jsonData(await listProducts(query.search));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = productCreateSchema.parse(await readJson(request));
    return jsonData(await createProduct(input), 201);
  } catch (error) {
    return jsonError(error);
  }
}
