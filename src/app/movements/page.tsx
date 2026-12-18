"use client";

import { ArrowDownLeft, ArrowUpRight, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import type { Product, Warehouse } from "@/lib/types";
import { EmptyState, ErrorState, LoadingState, PageHeader, Panel } from "@/components/ui";

type Movement = {
  id: string;
  change: number;
  reason: string;
  createdAt: string;
  warehouse: Warehouse;
  product: Product;
};

export default function MovementsPage() {
  const [rows, setRows] = useState<Movement[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Warehouse[]>("/api/warehouses").then(setWarehouses).catch((reason: unknown) => setError(errorMessage(reason)));
  }, []);
  useEffect(() => {
    let active = true;
    const query = warehouseId ? `?warehouseId=${encodeURIComponent(warehouseId)}` : "";
    api<Movement[]>(`/api/movements${query}`)
      .then((result) => { if (active) { setRows(result); setError(""); } })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [warehouseId]);

  return (
    <>
      <PageHeader eyebrow="INVENTORY / AUDIT TRAIL" title="Movement ledger" description="A traceable record of manual adjustments and completed transfers." />
      {error && rows.length > 0 && <ErrorState message={error} />}
      <Panel title="Inventory movements" description="Stock changes are written in the same transaction as their source action." action={<label className="compact-filter"><Search size={14} /><select aria-label="Filter movements by warehouse" value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)}><option value="">All warehouses</option>{warehouses.map((item) => <option value={item.id} key={item.id}>{item.code}</option>)}</select></label>}>
        {loading ? <LoadingState /> : error && rows.length === 0 ? <ErrorState message={error} /> : rows.length === 0 ? <EmptyState title="No movements recorded" description="Manual stock adjustments and completed transfers will appear here." /> : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Movement</th><th>Product</th><th>Warehouse</th><th>Change</th><th>Reason</th><th>When</th></tr></thead>
              <tbody>{rows.map((movement) => {
                const incoming = movement.change > 0;
                return <tr key={movement.id}>
                  <td><span className={`movement-mark${incoming ? " incoming" : ""}`}>{incoming ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}</span></td>
                  <td><span className="product-cell"><span><strong>{movement.product.name}</strong><small>{movement.product.sku}</small></span></span></td>
                  <td><span className="code-chip">{movement.warehouse.code}</span><small className="route-subtext">{movement.warehouse.name}</small></td>
                  <td><strong className={incoming ? "text-success" : "text-warning"}>{incoming ? "+" : ""}{movement.change.toLocaleString()}</strong></td>
                  <td>{movement.reason}</td>
                  <td>{new Date(movement.createdAt).toLocaleString()}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        )}
        {rows.length === 200 && <p className="table-caption">Showing the latest 200 movements.</p>}
      </Panel>
    </>
  );
}
