"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/client-api";
import type { Product, StockRow, Warehouse } from "@/lib/types";
import { ErrorState, LoadingState, PageHeader, Panel } from "@/components/ui";

type TransferFormItem = { productId: string; quantity: string };

export default function NewTransferPage() {
  const router = useRouter();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [stock, setStock] = useState<StockRow[]>([]);
  const [items, setItems] = useState<TransferFormItem[]>([{ productId: "", quantity: "1" }]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api<Warehouse[]>("/api/warehouses"), api<Product[]>("/api/products")])
      .then(([warehouseResult, productResult]) => {
        setWarehouses(warehouseResult);
        setProducts(productResult);
        setSourceId(warehouseResult[0]?.id ?? "");
        setDestinationId(warehouseResult[1]?.id ?? "");
      })
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!sourceId) return;
    let active = true;
    api<StockRow[]>(`/api/stock?warehouseId=${encodeURIComponent(sourceId)}`)
      .then((result) => { if (active) setStock(result); })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason)); });
    return () => { active = false; };
  }, [sourceId]);

  const stockFor = (productId: string) => stock.find((row) => row.productId === productId);
  const addItem = () => setItems((current) => [...current, { productId: "", quantity: "1" }]);
  const updateItem = (index: number, patch: Partial<TransferFormItem>) => {
    setItems((current) => current.map((item, position) => position === index ? { ...item, ...patch } : item));
  };
  const removeItem = (index: number) => setItems((current) => current.filter((_, position) => position !== index));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await api<{ id: string }>("/api/transfers", {
        method: "POST",
        body: JSON.stringify({
          sourceId,
          destinationId,
          note: note.trim() || undefined,
          items: items.map((item) => ({ productId: item.productId, quantity: Number(item.quantity) })),
        }),
      });
      router.push(`/transfers/${result.id}`);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Preparing transfer form…" />;

  return (
    <>
      <PageHeader eyebrow="OPERATIONS / TRANSFERS / NEW" title="Create transfer" description="Choose a source, destination, and the stock to move." action={<Link className="button button-quiet" href="/transfers"><ArrowLeft size={15} /> Back to transfers</Link>} />
      {error && <ErrorState message={error} />}
      {error && warehouses.length === 0 && products.length === 0 ? null : warehouses.length < 2 || products.length === 0 ? (
        <Panel title="Setup needed" description="Transfers need at least two warehouses and one product.">
          <p className="muted-copy">Create the required inventory records, then return to this form.</p>
          <div className="inline-actions"><Link className="button button-secondary" href="/warehouses">Manage warehouses</Link><Link className="button button-secondary" href="/products">Manage products</Link></div>
        </Panel>
      ) : (
        <form onSubmit={submit} className="transfer-form-layout">
          <Panel title="Transfer route" description="Source and destination must be different warehouses.">
            <div className="route-select-grid">
              <label>From warehouse<select value={sourceId} required onChange={(event) => setSourceId(event.target.value)}>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.code} · {warehouse.name}</option>)}</select></label>
              <div className="route-arrow"><ArrowRight size={19} /></div>
              <label>To warehouse<select value={destinationId} required onChange={(event) => setDestinationId(event.target.value)}>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.code} · {warehouse.name}</option>)}</select></label>
            </div>
          </Panel>
          <Panel title="Products to move" description="Available stock is checked again when a manager approves the request." action={<button type="button" className="button button-secondary" onClick={addItem}><Plus size={15} /> Add product</button>}>
            <div className="transfer-items">
              {items.map((item, index) => {
                const currentStock = stockFor(item.productId);
                const selectedElsewhere = new Set(items.filter((_, pos) => pos !== index).map((row) => row.productId).filter(Boolean));
                return (
                  <div className="transfer-item-row" key={`item-${index}`}>
                    <label className="item-product-select">Product<select value={item.productId} required onChange={(event) => updateItem(index, { productId: event.target.value })}><option value="" disabled>Select a product</option>{products.filter((product) => !selectedElsewhere.has(product.id)).map((product) => <option value={product.id} key={product.id}>{product.sku} · {product.name}</option>)}</select></label>
                    <label>Quantity<input value={item.quantity} required type="number" min="1" step="1" onChange={(event) => updateItem(index, { quantity: event.target.value })} /></label>
                    <div className="available-hint"><span>Available</span><strong>{currentStock?.available ?? 0}</strong></div>
                    <button className="icon-button danger-hover" type="button" disabled={items.length === 1} onClick={() => removeItem(index)} aria-label="Remove product"><Trash2 size={16} /></button>
                  </div>
                );
              })}
            </div>
            <label className="note-field">Transfer note <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Optional context for the receiving team" rows={3} /></label>
          </Panel>
          <div className="form-submit-row"><span>Request will be created as <strong>PENDING</strong>. Stock is reserved after approval.</span><button className="button button-primary" disabled={saving || sourceId === destinationId}>{saving ? "Submitting…" : "Create transfer request"}</button></div>
        </form>
      )}
    </>
  );
}
