/** Minimal browser globals for unit tests that touch localStorage / sessionStorage (run with Node's test runner). */

class MemoryStorage {
  private values = new Map<string, string>()
  getItem(key: string) {
    return this.values.has(key) ? (this.values.get(key) as string) : null
  }
  setItem(key: string, value: string) {
    this.values.set(key, String(value))
  }
  removeItem(key: string) {
    this.values.delete(key)
  }
  clear() {
    this.values.clear()
  }
  get length() {
    return this.values.size
  }
  key(index: number) {
    return [...this.values.keys()][index] ?? null
  }
}

/** Installs a fresh `window` with empty localStorage and sessionStorage; returns it for further stubbing. */
export function installWindow(extra: Record<string, unknown> = {}) {
  const win = { localStorage: new MemoryStorage(), sessionStorage: new MemoryStorage(), ...extra }
  ;(globalThis as { window?: unknown }).window = win
  return win as typeof win & Record<string, unknown>
}

export function removeWindow() {
  delete (globalThis as { window?: unknown }).window
}
