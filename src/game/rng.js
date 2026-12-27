/**
 * Convert a numeric or string seed into an unsigned 32-bit integer.
 * @param {number | string} seed
 * @returns {number}
 */
export function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return seed >>> 0;
  }

  const text = String(seed ?? 'safar-mein-suffer');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Create a deterministic seeded random number generator (mulberry32).
 * Safe to use in pure game logic without Math.random().
 * @param {number | string} seed
 * @returns {{
 *   next: () => number,
 *   int: (min: number, max: number) => number,
 *   pick: <T>(items: T[]) => T | undefined,
 *   shuffle: <T>(items: T[]) => T[]
 * }}
 */
export function createRng(seed) {
  let state = hashSeed(seed);

  /**
   * Return a float in [0, 1).
   * @returns {number}
   */
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Return an integer in [min, max] inclusive.
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function int(min, max) {
    const low = Math.ceil(min);
    const high = Math.floor(max);
    if (high < low) {
      throw new Error(`Invalid int range: ${min} to ${max}`);
    }
    return low + Math.floor(next() * (high - low + 1));
  }

  /**
   * Pick one random item from an array without mutating it.
   * @template T
   * @param {T[]} items
   * @returns {T | undefined}
   */
  function pick(items) {
    if (items.length === 0) {
      return undefined;
    }
    return items[int(0, items.length - 1)];
  }

  /**
   * Return a new shuffled copy of an array (Fisher-Yates).
   * @template T
   * @param {T[]} items
   * @returns {T[]}
   */
  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = int(0, i);
      const temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }

  return { next, int, pick, shuffle };
}
