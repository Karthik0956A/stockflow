"use client";

import Link from "next/link";
import { ArrowLeft, MapPin, Package, Save, SlidersHorizontal } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, errorMessage } from "@/lib/client-api";
import type { Product, StockRow, Warehouse } from "@/lib/types";
import { EmptyState, ErrorState, LoadingState, PageHeader, Panel } from "@/components/ui";

type WarehouseDetail = Warehouse & { stock: StockRow[] };

export default function WarehouseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [warehouse, setWarehouse] = useState<WarehouseDetail | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<WarehouseDetail>(`/api/warehouses/${id}`),
      api<Product[]>("/api/products"),
    ])
      .then(([warehouseResult, productResult]) => {
        if (active) {
          setWarehouse(warehouseResult);
          setProducts(productResult);
          setError("");
        }
      })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, reload]);

  async function saveWarehouse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!warehouse) return;
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await api(`/api/warehouses/${warehouse.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: form.get("name"), location: form.get("location") }),
      });
      refresh();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  async function adjustStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!warehouse) return;
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/stock", {
        method: "PUT",
        body: JSON.stringify({
          warehouseId: warehouse.id,
          productId: form.get("productId"),
          quantity: Number(form.get("quantity")),
        }),
      });
      refresh();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  if (loading && !warehouse) return <LoadingState label="Loading warehouse…" />;
  if (error && !warehouse) return <ErrorState message={error} onRetry={refresh} />;
  if (!warehouse) return <EmptyState title="Warehouse not found" description="This location may have been removed." />;

  return (
    <>
      <PageHeader
        eyebrow={`WAREHOUSE / ${warehouse.code}`}
        title={warehouse.name}
        description={<><MapPin size={14} /> {warehouse.location}</>}
        action={<Link className="button button-quiet" href="/warehouses"><ArrowLeft size={15} /> All warehouses</Link>}
      />
      {error && <ErrorState message={error} onRetry={refresh} />}
      <div className="detail-summary-grid">
        <div className="summary-card"><span>Tracked products</span><strong>{warehouse.stock.length}</strong><small>Product / warehouse combinations</small></div>
        <div className="summary-card"><span>Total quantity</span><strong>{warehouse.stock.reduce((sum, row) => sum + row.quantity, 0).toLocaleString()}</strong><small>Units physically in this location</small></div>
        <div className="summary-card"><span>Reserved</span><strong>{warehouse.stock.reduce((sum, row) => sum + row.reserved, 0).toLocaleString()}</strong><small>Allocated to approved transfers</small></div>
      </div>
      <div className="two-column-layout">
        <Panel title="Stock levels" description="On-hand, reserved, and available stock by product" action={<Package size={17} className="muted-icon" />}>
          {warehouse.stock.length === 0 ? <EmptyState title="No stock recorded" description="Set a stock level using the adjustment panel." /> : (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Product</th><th>On hand</th><th>Reserved</th><th>Available</th><th /></tr></thead>
                <tbody>
                  {warehouse.stock.map((row) => (
                    <tr key={row.productId}>
                      <td><span className="product-cell"><span className="product-mini-icon"><Package size={15} /></span><span><strong>{row.product.name}</strong><small>{row.product.sku}</small></span></span></td>
                      <td>{row.quantity.toLocaleString()}</td>
                      <td>{row.reserved.toLocaleString()}</td>
                      <td><strong>{row.available.toLocaleString()}</strong></td>
                      <td><button className="text-button" onClick={() => {
                        const select = document.querySelector<HTMLSelectElement>("#adjust-product");
                        const quantity = document.querySelector<HTMLInputElement>("#adjust-quantity");
                        if (select) select.value = row.productId;
                        if (quantity) quantity.value = String(row.quantity);
                      }}>Adjust</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <div className="form-column">
          <Panel title="Adjust inventory" description="Set a new total quantity. Reserved units cannot be reduced.">
            <form className="form-stack" onSubmit={adjustStock}>
              <label>Product<select id="adjust-product" name="productId" required defaultValue=""><option value="" disabled>Select a product</option>{products.map((product) => <option value={product.id} key={product.id}>{product.sku} · {product.name}</option>)}</select></label>
              <label>New total quantity<input id="adjust-quantity" name="quantity" type="number" min="0" step="1" required placeholder="e.g. 120" /></label>
              <button className="button button-primary button-wide" disabled={saving}>{saving ? "Saving…" : <><SlidersHorizontal size={15} /> Update stock</>}</button>
            </form>
            <p className="helper-callout">Every manual stock adjustment is recorded in the movement ledger.</p>
          </Panel>
          <Panel title="Location details" description="Update the warehouse name or location.">
            <form className="form-stack" onSubmit={saveWarehouse}>
              <label>Warehouse name<input name="name" defaultValue={warehouse.name} required minLength={2} /></label>
              <label>Location<input name="location" defaultValue={warehouse.location} required minLength={2} /></label>
              <button className="button button-secondary button-wide" disabled={saving}>{saving ? "Saving…" : <><Save size={15} /> Save details</>}</button>
            </form>
          </Panel>
        </div>
      </div>
    </>
  );
}
