"use client";

export function AnalyticsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading analytics">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl bg-white border border-[#dce4d8] p-4"
          >
            <div className="h-3 w-24 rounded bg-[#e6ece3]" />
            <div className="mt-4 h-7 w-20 rounded bg-[#dce4d8]" />
          </div>
        ))}
      </div>
      <div className="h-96 rounded-2xl bg-white border border-[#dce4d8] p-6">
        <div className="h-5 w-56 rounded bg-[#dce4d8] mb-6" />
        <div className="grid grid-cols-13 gap-1 h-72">
          {Array.from({ length: 52 }).map((_, i) => (
            <div key={i} className="rounded bg-[#eef2eb]" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function PredictionResultSkeleton() {
  return (
    <div className="rounded-2xl bg-white border border-[#dce4d8] p-6 animate-pulse space-y-5">
      <div className="flex justify-between">
        <div className="h-5 w-40 rounded bg-[#dce4d8]" />
        <div className="h-5 w-20 rounded-full bg-[#e6ece3]" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="h-24 rounded-xl bg-[#f1f5ef]" />
        <div className="h-24 rounded-xl bg-[#f1f5ef]" />
      </div>
      <div className="h-16 rounded-xl bg-[#f1f5ef]" />
      <div className="space-y-2.5">
        <div className="h-4 w-full rounded bg-[#eef2eb]" />
        <div className="h-4 w-5/6 rounded bg-[#eef2eb]" />
        <div className="h-4 w-4/6 rounded bg-[#eef2eb]" />
      </div>
    </div>
  );
}
