export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-surface-container-low rounded-xl overflow-hidden flex flex-col justify-between border border-surface-variant/30 animate-pulse"
    >
      <div>
        <div className="w-full aspect-[16/9] bg-surface-container-high" />
        <div className="p-4 flex flex-col gap-2.5">
          <div className="h-3.5 w-20 rounded bg-surface-container-high" />
          <div className="h-5 w-3/4 rounded bg-surface-container-high" />
          <div className="h-4 w-full rounded bg-surface-container-high" />
        </div>
      </div>

      <div className="p-4 pt-0 flex flex-col gap-3">
        <div className="h-6 w-24 rounded bg-surface-container-high" />
        <div className="grid grid-cols-2 gap-2">
          <div className="h-9 rounded-lg bg-surface-container-high" />
          <div className="h-9 rounded-lg bg-surface-container-high" />
        </div>
      </div>
    </div>
  );
}