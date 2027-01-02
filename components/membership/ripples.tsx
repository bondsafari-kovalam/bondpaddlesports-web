/** Concentric "ripple" rings used as the page's water motif. */
export function Ripples({ className = '', tone = 'cyan' }: { className?: string; tone?: 'cyan' | 'gold' }) {
  const stroke = tone === 'cyan' ? 'var(--color-teal-bright)' : 'var(--color-sand)'
  return (
    <svg viewBox="0 0 400 400" className={`pointer-events-none ${className}`} aria-hidden>
      {[60, 110, 160, 210].map((r, i) => <circle key={r} cx="200" cy="200" r={r} fill="none" stroke={stroke} strokeOpacity={0.22 - i * 0.045} strokeWidth={i === 0 ? 2 : 1.5} />)}
    </svg>
  )
}
