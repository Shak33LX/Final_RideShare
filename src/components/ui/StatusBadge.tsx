import { cn } from "../../utils/format";
import { formatStatusLabel } from "../../utils/profile";

type StatusBadgeProps = {
  status: string;
  className?: string;
};

function statusTone(status: string) {
  const normalized = status.toLowerCase();
  if (["captured", "paid", "confirmed", "active", "approved", "completed", "success"].some((s) => normalized.includes(s))) {
    return "success";
  }
  if (["pending", "processing", "review", "uploaded", "submitted", "upcoming"].some((s) => normalized.includes(s))) {
    return "warning";
  }
  if (["failed", "rejected", "cancelled", "canceled", "error"].some((s) => normalized.includes(s))) {
    return "danger";
  }
  return "neutral";
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const tone = statusTone(status);
  return (
    <span className={cn("status-badge", `status-badge--${tone}`, className)}>
      {formatStatusLabel(status)}
    </span>
  );
}
