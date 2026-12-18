"use client";

import Link from "next/link";
import { ArrowRight, MapPin, Package, Plus, Trash2, Warehouse as WarehouseIcon } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import type { Warehouse } from "@/lib/types";
import { EmptyState, ErrorState, LoadingState, PageHeader, Panel } from "@/components/ui";

export default function WarehousesPage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    api<Warehouse[]>("/api/warehouses")
      .then((result) => { if (active) { setWarehouses(result); setError(""); } })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await api<Warehouse>("/api/warehouses", {
        method: "POST",
        body: JSON.stringify({
          code: form.get("code"),
          name: form.get("name"),
          location: form.get("location"),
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

  async function remove(warehouse: Warehouse) {
    if (!window.confirm(`Delete ${warehouse.name}? Warehouses with stock or transfer history cannot be deleted.`)) return;
    try {
      await api<void>(`/api/warehouses/${warehouse.id}`, { method: "DELETE" });
      refresh();
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <>
      <PageHeader eyebrow="NETWORK / LOCATIONS" title="Warehouses" description="Manage your storage locations and the inventory held at each one." />
      {error && warehouses.length > 0 && <ErrorState message={error} onRetry={refresh} />}
      <div className="two-column-layout">
        <Panel title="Add a warehouse" description="Create a location to start tracking inventory.">
          <form className="form-stack" onSubmit={create}>
            <label>Warehouse code<input name="code" placeholder="e.g. WH-WEST" required minLength={2} maxLength={24} /></label>
            <label>Warehouse name<input name="name" placeholder="e.g. West Distribution Centre" required minLength={2} maxLength={100} /></label>
            <label>Location<input name="location" placeholder="City or address" required minLength={2} maxLength={120} /></label>
            <button className="button button-primary button-wide" disabled={saving}>{saving ? "Creating…" : <><Plus size={16} /> Create warehouse</>}</button>
          </form>
        </Panel>
        <Panel title="Warehouse network" description={`${warehouses.length} locations in your network`}>
          {loading && warehouses.length === 0 ? <LoadingState /> : error && warehouses.length === 0 ? <ErrorState message={error} onRetry={refresh} /> : warehouses.length === 0 ? <EmptyState title="No warehouses yet" description="Create your first warehouse using the form." /> : (
            <div className="warehouse-list">
              {warehouses.map((warehouse) => (
                <article className="warehouse-card" key={warehouse.id}>
                  <div className="warehouse-icon"><WarehouseIcon size={20} /></div>
                  <div className="warehouse-info">
                    <div className="warehouse-title"><Link href={`/warehouses/${warehouse.id}`}>{warehouse.name}</Link><span className="code-chip">{warehouse.code}</span></div>
                    <div className="warehouse-meta"><span><MapPin size={13} />{warehouse.location}</span><span><Package size={13} />{warehouse.productCount} products</span></div>
                  </div>
                  <div className="warehouse-units"><strong>{warehouse.totalUnits?.toLocaleString()}</strong><span>units</span></div>
                  <Link href={`/warehouses/${warehouse.id}`} className="icon-link" aria-label={`Open ${warehouse.name}`}><ArrowRight size={17} /></Link>
                  <button className="icon-button danger-hover" onClick={() => remove(warehouse)} aria-label={`Delete ${warehouse.name}`}><Trash2 size={16} /></button>
                </article>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
