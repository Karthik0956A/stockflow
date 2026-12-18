"use client";

import { Package, Plus, Search } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import type { Product } from "@/lib/types";
import { EmptyState, ErrorState, LoadingState, PageHeader, Panel } from "@/components/ui";

type ProductRow = Product & {
  _count: { stock: number };
  stock: { quantity: number; reserved: number }[];
};

export default function ProductsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    api<ProductRow[]>(`/api/products${query ? `?search=${encodeURIComponent(query)}` : ""}`)
      .then((result) => { if (active) { setProducts(result); setError(""); } })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query, reload]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await api<Product>("/api/products", {
        method: "POST",
        body: JSON.stringify({
          sku: form.get("sku"),
          name: form.get("name"),
          reorderLevel: Number(form.get("reorderLevel")),
        }),
      });
      formElement.reset();
      refresh();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader eyebrow="CATALOG / ITEMS" title="Products" description="Maintain the product catalog used by warehouse stock and transfer requests." />
      {error && products.length > 0 && <ErrorState message={error} onRetry={refresh} />}
      <div className="two-column-layout">
        <Panel title="Add a product" description="Each product needs a unique SKU.">
          <form className="form-stack" onSubmit={create}>
            <label>SKU<input name="sku" placeholder="e.g. CAB-001" required minLength={2} maxLength={32} /></label>
            <label>Product name<input name="name" placeholder="Product name" required minLength={2} maxLength={120} /></label>
            <label>Reorder level<input name="reorderLevel" type="number" min="0" step="1" defaultValue="10" required /><span className="field-hint">Dashboard alerts when available stock reaches this level.</span></label>
            <button className="button button-primary button-wide" disabled={saving}>{saving ? "Creating…" : <><Plus size={16} /> Create product</>}</button>
          </form>
        </Panel>
        <Panel title="Product catalog" description={`${products.length} matching products`}>
          <form className="search-field" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); }}>
            <Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search SKU or product name" /><button className="button button-quiet" type="submit">Search</button>
          </form>
          {loading && products.length === 0 ? <LoadingState /> : error && products.length === 0 ? <ErrorState message={error} onRetry={refresh} /> : products.length === 0 ? <EmptyState title="No products found" description={query ? "Try a different search or create a product." : "Create your first product to track stock."} /> : (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Product</th><th>SKU</th><th>Warehouses</th><th>Available units</th><th>Reorder level</th></tr></thead>
                <tbody>
                  {products.map((product) => {
                    const available = product.stock.reduce((sum, stock) => sum + stock.quantity - stock.reserved, 0);
                    return (
                      <tr key={product.id}>
                        <td><span className="product-cell"><span className="product-mini-icon"><Package size={15} /></span><strong>{product.name}</strong></span></td>
                        <td><span className="code-chip">{product.sku}</span></td>
                        <td>{product._count.stock}</td>
                        <td><strong className={available <= product.reorderLevel ? "text-warning" : ""}>{available}</strong></td>
                        <td>{product.reorderLevel} units</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
