"use client";

import Link from "next/link";
import { ArrowDownToLine, ArrowRight, ChevronLeft, ChevronRight, Plus, Search, SlidersHorizontal } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import type { Status, TransferRow, Warehouse } from "@/lib/types";
import { EmptyState, ErrorState, LoadingState, PageHeader, Panel, StatusPill } from "@/components/ui";

type TransferListResult = { rows: TransferRow[]; meta: { page: number; limit: number; total: number; pages: number } };
const statuses: Status[] = ["PENDING", "APPROVED", "IN_TRANSIT", "COMPLETED", "REJECTED", "CANCELLED"];

export default function TransfersPage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [rows, setRows] = useState<TransferRow[]>([]);
  const [meta, setMeta] = useState<TransferListResult["meta"]>({ page: 1, limit: 20, total: 0, pages: 0 });
  const [status, setStatus] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState({ status: "", warehouseId: "", q: "", from: "", to: "", page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload((value) => value + 1), []);

  useEffect(() => {
    api<Warehouse[]>("/api/warehouses").then(setWarehouses).catch((reason: unknown) => setError(errorMessage(reason)));
  }, []);

  useEffect(() => {
    let active = true;
    const search = new URLSearchParams({ page: String(query.page), limit: "20" });
    if (query.status) search.set("status", query.status);
    if (query.warehouseId) search.set("warehouseId", query.warehouseId);
    if (query.q) search.set("q", query.q);
    if (query.from) search.set("from", new Date(`${query.from}T00:00:00.000Z`).toISOString());
    if (query.to) search.set("to", new Date(`${query.to}T23:59:59.999Z`).toISOString());
    api<TransferListResult>(`/api/transfers?${search}`)
      .then((result) => { if (active) { setRows(result.rows); setMeta(result.meta); setError(""); } })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query, reload]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery({ status, warehouseId, q: q.trim(), from, to, page: 1 });
  }

  const exportQuery = new URLSearchParams();
  if (query.status) exportQuery.set("status", query.status);
  if (query.warehouseId) exportQuery.set("warehouseId", query.warehouseId);
  if (query.q) exportQuery.set("q", query.q);
  if (query.from) exportQuery.set("from", new Date(`${query.from}T00:00:00.000Z`).toISOString());
  if (query.to) exportQuery.set("to", new Date(`${query.to}T23:59:59.999Z`).toISOString());

  return (
    <>
      <PageHeader eyebrow="OPERATIONS / TRANSFERS" title="Transfers" description="Track requests, approvals, dispatches, and completed warehouse movements." action={<Link className="button button-primary" href="/transfers/new"><Plus size={16} /> New transfer</Link>} />
      {error && rows.length > 0 && <ErrorState message={error} onRetry={refresh} />}
      <Panel title="Transfer history" description={`${meta.total} transfers found`} action={<a className="button button-secondary" href={`/api/transfers/export?${exportQuery}`}><ArrowDownToLine size={15} /> Export CSV</a>}>
        <form className="filter-toolbar" onSubmit={applyFilters}>
          <label className="search-field filter-search"><Search size={16} /><input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Reference, note, warehouse…" /></label>
          <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item.replace("_", " ")}</option>)}</select>
          <select aria-label="Filter by warehouse" value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)}><option value="">All warehouses</option>{warehouses.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select>
          <details className="date-filter"><summary><SlidersHorizontal size={15} /> Dates</summary><div><label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div></details>
          <button className="button button-secondary" type="submit">Apply</button>
        </form>
        {loading && rows.length === 0 ? <LoadingState /> : error && rows.length === 0 ? <ErrorState message={error} onRetry={refresh} /> : rows.length === 0 ? <EmptyState title="No transfers match" description="Adjust the filters or create a new transfer request." /> : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Reference</th><th>Warehouse route</th><th>Products</th><th>Created</th><th>Status</th><th /></tr></thead>
                <tbody>{rows.map((transfer) => (
                  <tr key={transfer.id}>
                    <td><Link className="reference-link" href={`/transfers/${transfer.id}`}>{transfer.reference}</Link></td>
                    <td><span className="route-text"><span>{transfer.source.code}</span><ArrowRight size={13} /><span>{transfer.destination.code}</span></span><small className="route-subtext">{transfer.source.name} → {transfer.destination.name}</small></td>
                    <td>{transfer._count?.items ?? "—"} items</td>
                    <td>{new Date(transfer.createdAt).toLocaleDateString()}</td>
                    <td><StatusPill status={transfer.status} /></td>
                    <td><Link className="icon-link" href={`/transfers/${transfer.id}`} aria-label={`View ${transfer.reference}`}><ArrowRight size={16} /></Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <div className="pagination">
              <span>Showing {meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1}–{Math.min(meta.page * meta.limit, meta.total)} of {meta.total}</span>
              <div><button className="icon-button" disabled={meta.page <= 1} onClick={() => setQuery((value) => ({ ...value, page: value.page - 1 }))} aria-label="Previous page"><ChevronLeft size={17} /></button><span>Page {meta.page} of {Math.max(1, meta.pages)}</span><button className="icon-button" disabled={meta.page >= meta.pages} onClick={() => setQuery((value) => ({ ...value, page: value.page + 1 }))} aria-label="Next page"><ChevronRight size={17} /></button></div>
            </div>
          </>
        )}
      </Panel>
    </>
  );
}
