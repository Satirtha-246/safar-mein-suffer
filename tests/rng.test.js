import { describe, expect, it } from 'vitest';
import { createRng, hashSeed } from '../src/game/rng.js';

describe('rng', () => {
  it('hashes strings deterministically into unsigned 32-bit integers', () => {
    const a = hashSeed('DARJEELING');
    const b = hashSeed('DARJEELING');
    const c = hashSeed('GOA');

    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(0xffffffff);
  });

  it('produces the exact same sequence for the same seed', () => {
    const rngA = createRng(42);
    const rngB = createRng(42);

    const seqA = [rngA.next(), rngA.next(), rngA.next()];
    const seqB = [rngB.next(), rngB.next(), rngB.next()];

    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const rngA = createRng('room-one');
    const rngB = createRng('room-two');

    expect(rngA.next()).not.toBe(rngB.next());
  });

  it('keeps next() in [0, 1) and int(min, max) inclusive', () => {
    const rng = createRng(99);
    for (let i = 0; i < 100; i += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);

      const roll = rng.int(2, 5);
      expect(roll).toBeGreaterThanOrEqual(2);
      expect(roll).toBeLessThanOrEqual(5);
    }
  });

  it('throws on an invalid int range', () => {
    const rng = createRng(7);
    expect(() => rng.int(5, 2)).toThrow('Invalid int range');
  });

  it('picks items safely and handles empty arrays', () => {
    const rng = createRng(12);
    expect(rng.pick([])).toBeUndefined();
    expect(['a', 'b', 'c']).toContain(rng.pick(['a', 'b', 'c']));
  });

  it('shuffles without mutating the original array', () => {
    const original = [1, 2, 3, 4, 5];
    const rng = createRng(123);
    const shuffled = rng.shuffle(original);

    expect(original).toEqual([1, 2, 3, 4, 5]);
    expect(shuffled).toHaveLength(original.length);
    expect([...shuffled].sort()).toEqual(original);
  });
});
