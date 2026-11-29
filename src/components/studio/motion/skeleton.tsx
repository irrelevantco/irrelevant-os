import { cn } from "@/lib/utils";
const Block = ({ className = "" }: { className?: string }) => (
  <span aria-hidden="true" className={cn("studio-skeleton-block", className)} />
);
export function SkeletonMetric() {
  return (
    <div
      className="studio-skeleton-card studio-skeleton-metric"
      aria-hidden="true"
    >
      <Block className="h-3 w-28" />
      <Block className="mt-7 h-9 w-20" />
      <Block className="mt-4 h-2 w-40" />
    </div>
  );
}
export function SkeletonCard() {
  return (
    <div className="studio-skeleton-card" aria-hidden="true">
      <Block className="h-5 w-40" />
      <Block className="mt-4 h-3 w-3/4" />
      <Block className="mt-3 h-3 w-1/2" />
      <Block className="mt-6 h-9 w-28" />
    </div>
  );
}
export function SkeletonRow() {
  return (
    <div className="studio-skeleton-row" aria-hidden="true">
      <Block className="h-9 w-9 rounded-lg" />
      <div className="flex-1">
        <Block className="h-3 w-2/5" />
        <Block className="mt-3 h-2 w-3/5" />
      </div>
      <Block className="h-6 w-16" />
    </div>
  );
}
export function StudioSkeleton({
  layout = "dashboard",
}: {
  layout?: "dashboard" | "editor" | "table";
}) {
  return (
    <section
      role="status"
      aria-label="Loading workspace"
      aria-busy="true"
      className="studio-skeleton"
    >
      <span className="sr-only">Loading your workspace…</span>
      <Block className="mb-3 h-3 w-32" />
      <Block className="mb-8 h-9 w-64" />
      {layout === "dashboard" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <SkeletonMetric key={i} />
            ))}
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </>
      ) : layout === "editor" ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,1fr)]">
          <div className="studio-skeleton-card aspect-video">
            <Block className="h-full w-full" />
          </div>
          <div className="studio-skeleton-card">
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </div>
        </div>
      ) : (
        <div className="studio-skeleton-card">
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      )}
    </section>
  );
}
