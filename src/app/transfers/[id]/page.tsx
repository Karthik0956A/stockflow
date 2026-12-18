"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CircleCheck, CircleX, Package, Send, Truck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, errorMessage } from "@/lib/client-api";
import type { Status } from "@/lib/types";
import { ErrorState, LoadingState, PageHeader, Panel, StatusPill } from "@/components/ui";

type TransferDetail = {
  id: string;
  number: number;
  reference: string;
  status: Status;
  note?: string | null;
  createdAt: string;
  source: { id: string; code: string; name: string; location: string };
  destination: { id: string; code: string; name: string; location: string };
  items: { productId: string; quantity: number; product: { id: string; sku: string; name: string } }[];
  history: { id: string; fromStatus: Status | null; toStatus: Status; note?: string | null; changedAt: string }[];
};

const actionPresentation = {
  approve: { label: "Approve request", icon: Check, className: "button-primary" },
  reject: { label: "Reject request", icon: CircleX, className: "button-danger" },
  dispatch: { label: "Mark in transit", icon: Truck, className: "button-secondary" },
  complete: { label: "Complete transfer", icon: CircleCheck, className: "button-primary" },
  cancel: { label: "Cancel transfer", icon: CircleX, className: "button-quiet" },
} as const;

function actionsFor(status: Status) {
  if (status === "PENDING") return ["approve", "reject", "cancel"] as const;
  if (status === "APPROVED") return ["dispatch", "cancel"] as const;
  if (status === "IN_TRANSIT") return ["complete"] as const;
  return [];
}

export default function TransferDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [transfer, setTransfer] = useState<TransferDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    api<TransferDetail>(`/api/transfers/${id}`)
      .then((result) => { if (active) { setTransfer(result); setError(""); } })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, reload]);

  async function performAction(action: keyof typeof actionPresentation) {
    if (!transfer) return;
    const labels: Record<keyof typeof actionPresentation, string> = {
      approve: "Approve this transfer and reserve source stock?",
      reject: "Reject this transfer request?",
      dispatch: "Mark the transfer as in transit?",
      complete: "Complete this transfer? Stock will move exactly once.",
      cancel: "Cancel this transfer?",
    };
    if (!window.confirm(labels[action])) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/transfers/${transfer.id}/status`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      refresh();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  if (loading && !transfer) return <LoadingState label="Loading transfer…" />;
  if (!transfer) return <ErrorState message={error || "Transfer not found"} onRetry={refresh} />;
  const actions = actionsFor(transfer.status);
  const totalUnits = transfer.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <PageHeader eyebrow={`TRANSFER / ${transfer.reference}`} title={transfer.reference} description="Transfer request details, stock items, and status history." action={<Link className="button button-quiet" href="/transfers"><ArrowLeft size={15} /> All transfers</Link>} />
      {error && <ErrorState message={error} onRetry={refresh} />}
      <div className="transfer-detail-heading">
        <div><StatusPill status={transfer.status} /><span className="created-label">Created {new Date(transfer.createdAt).toLocaleString()}</span></div>
        {actions.length > 0 && <div className="inline-actions">{actions.map((action) => {
          const presentation = actionPresentation[action];
          const Icon = presentation.icon;
          return <button key={action} className={`button ${presentation.className}`} disabled={busy} onClick={() => performAction(action)}><Icon size={15} />{busy ? "Updating…" : presentation.label}</button>;
        })}</div>}
      </div>
      <div className="detail-summary-grid">
        <div className="summary-card"><span>Products</span><strong>{transfer.items.length}</strong><small>Unique product lines</small></div>
        <div className="summary-card"><span>Total units</span><strong>{totalUnits.toLocaleString()}</strong><small>Across all product lines</small></div>
        <div className="summary-card"><span>Transfer status</span><strong className="summary-status">{transfer.status.replace("_", " ")}</strong><small>{transfer.status === "COMPLETED" ? "Stock movement recorded" : "Status history is auditable"}</small></div>
      </div>
      <div className="dashboard-grid transfer-detail-grid">
        <Panel title="Transfer route" description={transfer.note || "No transfer note provided."}>
          <div className="transfer-route-card">
            <div className="route-location"><span className="route-dot route-dot-source" /><div><small>SOURCE WAREHOUSE</small><strong>{transfer.source.name}</strong><span>{transfer.source.code} · {transfer.source.location}</span></div></div>
            <div className="route-connector"><span /><ArrowRight size={17} /></div>
            <div className="route-location"><span className="route-dot route-dot-destination" /><div><small>DESTINATION WAREHOUSE</small><strong>{transfer.destination.name}</strong><span>{transfer.destination.code} · {transfer.destination.location}</span></div></div>
          </div>
          <div className="transfer-items-detail">
            <h3><Package size={16} /> Products in this transfer</h3>
            {transfer.items.map((item) => <div className="detail-item-row" key={item.productId}><span><strong>{item.product.name}</strong><small>{item.product.sku}</small></span><strong>{item.quantity.toLocaleString()} units</strong></div>)}
          </div>
        </Panel>
        <Panel title="Activity timeline" description="Every status change is recorded with its timestamp.">
          <div className="timeline">
            {transfer.history.map((item, index) => (
              <div className="timeline-item" key={item.id}>
                <span className={`timeline-marker${index === transfer.history.length - 1 ? " current" : ""}`}>{index === 0 ? <Send size={12} /> : <Check size={12} />}</span>
                <div className="timeline-copy"><strong>{item.toStatus.replace("_", " ")}</strong><span>{item.note || (item.fromStatus ? `Changed from ${item.fromStatus.replace("_", " ")}` : "Transfer created")}</span><small>{new Date(item.changedAt).toLocaleString()}</small></div>
              </div>
            ))}
          </div>
          {actions.length === 0 && <div className="final-state-note">This transfer is in a final status. No further actions are available.</div>}
        </Panel>
      </div>
    </>
  );
}
