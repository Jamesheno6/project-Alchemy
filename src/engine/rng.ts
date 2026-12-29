/** Seeded, reproducible generator (mulberry32). Same seed + same content version = same exercise. */
export class Rng {
  private s: number
  readonly seed: number
  constructor(seed: number) { this.seed = seed >>> 0; this.s = this.seed }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0
    let t = this.s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  /** Inclusive integer range. */
  int(lo: number, hi: number): number { return lo + Math.floor(this.next() * (hi - lo + 1)) }
  pick<T>(xs: readonly T[]): T { return xs[this.int(0, xs.length - 1)] }
  ints(n: number, lo: number, hi: number): number[] { return Array.from({ length: n }, () => this.int(lo, hi)) }
  shuffle<T>(xs: readonly T[]): T[] {
    const a = [...xs]
    for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); [a[i], a[j]] = [a[j], a[i]] }
    return a
  }
}
export const freshSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]
