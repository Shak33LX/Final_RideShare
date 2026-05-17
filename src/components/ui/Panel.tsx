import { cn } from "../../utils/format";

export function PanelTitle({ title, value }: { title: string; value?: string }) {
  return (
    <div className="panel-title">
      <h2>{title}</h2>
      {value ? <span>{value}</span> : null}
    </div>
  );
}

export function StatCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="stat-card">
      <span className="stat-card-label">{label}</span>
      <strong className="stat-card-value" title={value}>
        {value}
      </strong>
      <small className="stat-card-detail">{detail}</small>
    </article>
  );
}

export function InfoRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("info-row", strong && "strong")}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
