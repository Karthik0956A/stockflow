import { jsonError } from "@/lib/api-response";
import { transferListQuerySchema } from "@/lib/schemas";
import { exportTransfers } from "@/server/transfer.service";
import { transferReference } from "@/server/transfer-rules";

export const dynamic = "force-dynamic";

function csvCell(value: string | number | Date | null | undefined) {
  let text = value instanceof Date ? value.toISOString() : String(value ?? "");
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  try {
    const query = transferListQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    const transfers = await exportTransfers(query);
    const header = ["Reference", "Status", "Created", "Source", "Destination", "Product SKU", "Product", "Quantity", "Note"];
    const rows = transfers.flatMap((transfer) =>
      transfer.items.map((item) => [
        transferReference(transfer.number),
        transfer.status,
        transfer.createdAt,
        `${transfer.source.code} - ${transfer.source.name}`,
        `${transfer.destination.code} - ${transfer.destination.name}`,
        item.product.sku,
        item.product.name,
        item.quantity,
        transfer.note,
      ]),
    );
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    return new Response(`\uFEFF${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="stockflow-transfers.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
