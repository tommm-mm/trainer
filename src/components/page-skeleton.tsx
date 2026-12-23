import { BottomNav } from "./bottom-nav";

/** Shown at once on a tap, while the screen's data loads. */
export function PageSkeleton({ active, title }: { active: string; title: string }) {
  return (
    <>
      <main aria-busy="true" className="mx-auto w-full max-w-md flex-1 px-4 pb-28 pt-6">
        <div className="mb-4">
          <div className="mb-1 h-4 w-28 animate-pulse rounded bg-neutral-900" />
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        </div>
        {["h-28", "h-44", "h-36"].map((h) => (
          <div key={h} className={`mb-4 ${h} animate-pulse rounded-2xl bg-neutral-900`} />
        ))}
      </main>
      <BottomNav active={active} />
    </>
  );
}
