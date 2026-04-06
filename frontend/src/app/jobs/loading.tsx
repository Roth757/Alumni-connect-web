export default function JobsLoading() {
  return (
    <div className="min-h-full bg-[#F6F7FB] px-4 pb-10 md:px-6 xl:px-8">
      <div className="mx-auto mt-6 w-full max-w-[1380px] space-y-6">
        <div className="h-[220px] animate-pulse rounded-[28px] border border-slate-200 bg-slate-100" />

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-6">
            <div className="h-[220px] animate-pulse rounded-[28px] border border-slate-200 bg-slate-100" />

            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-56 animate-pulse rounded-[28px] border border-slate-200 bg-slate-100"
                />
              ))}
            </div>
          </div>

          <div className="h-[280px] animate-pulse rounded-[28px] border border-slate-200 bg-slate-100" />
        </div>

        <div className="h-32 animate-pulse rounded-[28px] border border-slate-200 bg-slate-100" />
      </div>
    </div>
  );
}
