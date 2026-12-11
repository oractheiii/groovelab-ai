/**
 * Deterministic seeded PRNG (Mulberry32) for reproducible groove generation and humanization.
 */
export class SeededRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
    if (this.state === 0) this.state = 0x6d2b79f5;
  }

  /** Returns float in [0, 1) */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns float in [min, max) */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns integer in [min, max] inclusive */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Approximate Gaussian (bell-curve) centered at 0, range roughly [-1, 1] */
  gaussian(): number {
    return (this.next() + this.next() + this.next() - 1.5) / 1.5;
  }

  /** Returns true with probability p in [0, 1] */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Pick random element from non-empty array */
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }
}
