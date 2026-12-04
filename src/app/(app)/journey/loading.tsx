export default function JourneyLoading() {
  return (
    <div className="min-w-0 space-y-6" aria-busy="true">
      <p className="sr-only">Загрузка путешествия</p>
      <div className="h-8 w-40 max-w-full animate-pulse rounded-lg bg-white/10" />

      <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="card min-w-0 space-y-4 lg:order-2">
          <div className="h-5 w-2/3 max-w-full animate-pulse rounded bg-white/10" />
          <div className="h-8 w-1/2 max-w-full animate-pulse rounded bg-white/10" />
          <div className="h-3 w-full animate-pulse rounded-full bg-white/10" />
          <div className="h-4 w-1/3 max-w-full animate-pulse rounded bg-white/10" />
        </div>

        <div className="min-w-0 space-y-4 lg:order-1">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="min-w-0 space-y-2">
              <div className="h-5 w-1/2 max-w-full animate-pulse rounded bg-white/10" />
              <div className="h-12 w-full animate-pulse rounded-xl bg-white/10" />
              <div className="h-12 w-full animate-pulse rounded-xl bg-white/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
