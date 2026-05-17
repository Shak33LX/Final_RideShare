export function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <div className="skeleton-stack" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-card" key={index} />
      ))}
    </div>
  );
}

export function SkeletonCard() {
  return <div className="skeleton-card" aria-hidden="true" />;
}
