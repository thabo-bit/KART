export function CardSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="aspect-square skeleton" />
      <div className="p-3 space-y-2">
        <div className="h-3 skeleton rounded" />
        <div className="h-3 skeleton rounded w-2/3" />
        <div className="h-4 skeleton rounded w-1/3 mt-2" />
      </div>
    </div>
  );
}

export function StatSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="h-6 skeleton rounded w-1/2 mx-auto" />
      <div className="h-3 skeleton rounded w-2/3 mx-auto mt-2" />
    </div>
  );
}