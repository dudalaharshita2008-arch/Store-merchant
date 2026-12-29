export function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-stone-200/70" />
        ))}
      </div>
      <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="h-10 rounded-xl bg-stone-200/60" />
        ))}
      </div>
    </div>
  );
}
