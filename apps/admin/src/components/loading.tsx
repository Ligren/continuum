export function CardSkeleton() {
  return (
    <div className="h-28 animate-pulse rounded-xl border border-gray-200 bg-white" />
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 animate-pulse rounded-lg bg-gray-100"
        />
      ))}
    </div>
  );
}
