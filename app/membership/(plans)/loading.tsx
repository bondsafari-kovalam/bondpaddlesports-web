export default function Loading() {
  return (
    <main className="min-h-screen bg-paper" aria-busy="true" aria-label="Loading membership">
      <div className="h-[520px] animate-pulse bg-ink" />
      <div className="mx-auto grid max-w-7xl gap-5 px-5 py-24 lg:grid-cols-3 lg:px-8">
        {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-[560px] animate-pulse rounded-3xl bg-line" aria-hidden />)}
      </div>
    </main>
  )
}
