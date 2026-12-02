/** Shown while a location loads from the API: the hero, the overview and the booking panel. */
export default function Loading() {
  return (
    <main className="min-h-screen bg-paper" aria-busy="true" aria-label="Loading location">
      <div className="flex min-h-[600px] items-end bg-ink pb-16 lg:min-h-[660px] lg:pb-20">
        <div className="mx-auto w-full max-w-7xl animate-pulse px-5 lg:px-8">
          <div className="h-3 w-40 rounded-full bg-white/10" />
          <div className="mt-8 h-6 w-28 rounded-full bg-white/10" />
          <div className="mt-5 h-16 w-full max-w-lg rounded-2xl bg-white/10" />
          <div className="mt-5 h-4 w-60 rounded-full bg-white/10" />
          <div className="mt-8 flex gap-3"><div className="h-12 w-36 rounded-full bg-white/10" /><div className="h-12 w-44 rounded-full bg-white/10" /></div>
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl animate-pulse gap-12 px-5 py-16 lg:grid-cols-[1fr_400px] lg:gap-14 lg:px-8 lg:py-24">
        <div className="space-y-4">
          <div className="h-3 w-32 rounded-full bg-mist" />
          <div className="h-10 w-80 max-w-full rounded-2xl bg-mist" />
          <div className="grid gap-px overflow-hidden rounded-3xl sm:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-24 bg-mist" />)}</div>
        </div>
        <div className="h-64 rounded-3xl bg-mist" />
      </div>
    </main>
  )
}
