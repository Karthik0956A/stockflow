import type { ReactNode } from "react";
import type { Status } from "@/lib/types";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action && <div className="page-action">{action}</div>}
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const statusLabel: Record<Status, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  IN_TRANSIT: "In transit",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export function StatusPill({ status }: { status: Status }) {
  return <span className={`status-pill status-${status.toLowerCase()}`}>{statusLabel[status]}</span>;
}

export function LoadingState({ label = "Loading data…" }: { label?: string }) {
  return <div className="state-box" role="status"><span className="spinner" />{label}</div>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state-box state-error" role="alert">
      <span>{message}</span>
      {onRetry && <button className="button button-quiet" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">↗</span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  accent = "blue",
}: {
  label: string;
  value: string | number;
  detail: string;
  accent?: "blue" | "green" | "orange" | "purple";
}) {
  return (
    <article className={`metric-card metric-${accent}`}>
      <div className="metric-topline"><span>{label}</span><span className="metric-mark" /></div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
