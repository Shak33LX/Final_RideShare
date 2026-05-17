export function EmptyState({ title, action }: { title: string; action: string }) {
  return (
    <div className="empty-state" role="status">
      <div className="empty-state-icon" aria-hidden="true" />
      <strong>{title}</strong>
      <span>{action}</span>
    </div>
  );
}
