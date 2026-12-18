import { jsonData, jsonError } from "@/lib/api-response";
import { getDashboard } from "@/server/dashboard.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return jsonData(await getDashboard());
  } catch (error) {
    return jsonError(error);
  }
}
