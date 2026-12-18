"use client";

import Link from "next/link";
import { ArrowRight, Boxes, CircleAlert, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import type { Status, TransferRow } from "@/lib/types";
import { MetricCard, PageHeader, Panel, LoadingState, ErrorState, EmptyState, StatusPill } from "@/components/ui";

type DashboardData = {
  counts: Record<Status, number>;
  totals: { warehouses: number; products: number; units: number };
  lowStock: {
    warehouse: { id: string; code: string; name: string };
    product: { id: string; sku: string; name: string; reorderLevel: number };
    quantity: number;
    reserved: number;
    available: number;
  }[];
  recent: (TransferRow & { _count: { items: number } })[];
};

const workflow: { status: Status; label: string; color: string }[] = [
  { status: "PENDING", label: "Pending", color: "var(--orange)" },
  { status: "APPROVED", label: "Approved", color: "var(--blue)" },
  { status: "IN_TRANSIT", label: "In transit", color: "var(--purple)" },
  { status: "COMPLETED", label: "Completed", color: "var(--green)" },
];

export default function Home() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    api<DashboardData>("/api/dashboard")
      .then((result) => { if (active) { setData(result); setError(""); } })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  const maxStatusCount = Math.max(...workflow.map((item) => data?.counts[item.status] ?? 0), 1);
  const totalActive = (data?.counts.PENDING ?? 0) + (data?.counts.APPROVED ?? 0) + (data?.counts.IN_TRANSIT ?? 0);

  return (
    <>
      <PageHeader
        eyebrow="STOCKFLOW / OPERATIONS"
        title="Inventory overview"
        description="A clear view of stock health and warehouse movements."
        action={<Link className="button button-primary" href="/transfers/new"><Plus size={16} /> New transfer</Link>}
      />
      {loading && !data ? <LoadingState label="Loading your inventory overview…" /> : error && !data ? <ErrorState message={error} onRetry={refresh} /> : data ? (
        <div className="dashboard-stack">
          {error && <ErrorState message={error} onRetry={refresh} />}
          <div className="metric-grid">
            <MetricCard label="Total inventory" value={data.totals.units.toLocaleString()} detail="Physical units across all locations" accent="blue" />
            <MetricCard label="Active transfers" value={totalActive} detail={`${data.counts.PENDING} awaiting approval`} accent="orange" />
            <MetricCard label="Warehouses" value={data.totals.warehouses} detail="Connected stock locations" accent="purple" />
            <MetricCard label="Products" value={data.totals.products} detail={`${data.lowStock.length} need attention`} accent="green" />
          </div>
          <div className="dashboard-grid">
            <Panel title="Transfer pipeline" description="Requests by current status" action={<Link className="text-link" href="/transfers">View all <ArrowRight size={14} /></Link>}>
              <div className="pipeline-chart">
                {workflow.map((item) => {
                  const count = data.counts[item.status];
                  const percentage = Math.max(count > 0 ? 8 : 0, (count / maxStatusCount) * 100);
                  return (
                    <Link href="/transfers" className="pipeline-row" key={item.status}>
                      <div className="pipeline-meta"><span><i style={{ backgroundColor: item.color }} />{item.label}</span><strong>{count}</strong></div>
                      <div className="pipeline-track"><span style={{ width: `${percentage}%`, backgroundColor: item.color }} /></div>
                    </Link>
                  );
                })}
                <div className="pipeline-foot"><span>Total tracked</span><strong>{Object.values(data.counts).reduce((sum, count) => sum + count, 0)} transfers</strong></div>
              </div>
            </Panel>
            <Panel title="Stock watch" description="Items at or below their reorder level" action={<Link className="text-link" href="/products">Manage products <ArrowRight size={14} /></Link>}>
              {data.lowStock.length === 0 ? <EmptyState title="Stock levels look good" description="No products are currently below their reorder level." /> : (
                <div className="stock-watch-list">
                  {data.lowStock.map((row) => (
                    <Link href={`/warehouses/${row.warehouse.id}`} className="stock-watch-item" key={`${row.warehouse.code}-${row.product.id}`}>
                      <div className="watch-icon"><CircleAlert size={17} /></div>
                      <div className="watch-copy"><strong>{row.product.name}</strong><span>{row.product.sku} · {row.warehouse.code}</span></div>
                      <div className="watch-quantity"><strong>{row.available}</strong><span>/ {row.product.reorderLevel} min</span></div>
                    </Link>
                  ))}
                </div>
              )}
            </Panel>
          </div>
          <Panel title="Recent transfers" description="The latest activity across your network" action={<Link className="text-link" href="/transfers">Transfer history <ArrowRight size={14} /></Link>}>
            {data.recent.length === 0 ? <EmptyState title="No transfers yet" description="Create your first stock transfer to start tracking movement." /> : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Reference</th><th>Route</th><th>Items</th><th>Created</th><th>Status</th><th /></tr></thead>
                  <tbody>
                    {data.recent.map((transfer) => (
                      <tr key={transfer.id}>
                        <td><Link className="reference-link" href={`/transfers/${transfer.id}`}>{transfer.reference}</Link></td>
                        <td><span className="route-text">{transfer.source.name}<ArrowRight size={13} />{transfer.destination.name}</span></td>
                        <td>{transfer._count.items} products</td>
                        <td>{new Date(transfer.createdAt).toLocaleDateString()}</td>
                        <td><StatusPill status={transfer.status} /></td>
                        <td><Link className="icon-link" href={`/transfers/${transfer.id}`} aria-label={`View ${transfer.reference}`}><ArrowRight size={16} /></Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <div className="dashboard-footnote"><span><Boxes size={15} /> StockFlow keeps inventory, reservations, and movement history in sync.</span><span>{data.counts.COMPLETED} transfers completed</span></div>
        </div>
      ) : <ErrorState message="Dashboard data is not available." onRetry={refresh} />}
    </>
  );
}
