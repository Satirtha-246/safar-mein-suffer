import { describe, expect, it } from 'vitest';
import { getNextStep, pickNextChallenge } from '../src/game/events.js';
import { createRng } from '../src/game/rng.js';

const SAMPLE_CHALLENGES = [
  { id: 'm1', slot: 'morning' },
  { id: 'm2', slot: 'morning' },
  { id: 'a1', slot: 'afternoon' },
  { id: 'e1', slot: 'evening' },
];

describe('events', () => {
  it('picks a challenge matching the requested slot and skips used items', () => {
    const rng = createRng(10);
    const picked = pickNextChallenge(SAMPLE_CHALLENGES, {
      slot: 'morning',
      usedIds: ['m1'],
      rng,
    });

    expect(picked?.id).toBe('m2');
  });

  it('prefers unseen items over seen items, then falls back to unused seen items', () => {
    const rng = createRng(10);
    const unseenPick = pickNextChallenge(SAMPLE_CHALLENGES, {
      slot: 'morning',
      usedIds: [],
      seenIds: ['m1'],
      rng,
    });
    expect(unseenPick?.id).toBe('m2');

    const fallbackPick = pickNextChallenge(SAMPLE_CHALLENGES, {
      slot: 'morning',
      usedIds: ['m2'],
      seenIds: ['m1'],
      rng,
    });
    expect(fallbackPick?.id).toBe('m1');
  });

  it('returns null when no unused challenges remain for the slot', () => {
    const rng = createRng(3);
    const picked = pickNextChallenge(SAMPLE_CHALLENGES, {
      slot: 'afternoon',
      usedIds: ['a1'],
      rng,
    });

    expect(picked).toBeNull();
  });

  it('steps through morning, afternoon and evening across all days', () => {
    expect(getNextStep({ day: 1, slot: 'morning', totalDays: 3 })).toEqual({
      done: false,
      day: 1,
      slot: 'afternoon',
    });
    expect(getNextStep({ day: 1, slot: 'afternoon', totalDays: 3 })).toEqual({
      done: false,
      day: 1,
      slot: 'evening',
    });
    expect(getNextStep({ day: 1, slot: 'evening', totalDays: 3 })).toEqual({
      done: false,
      day: 2,
      slot: 'morning',
    });
    expect(getNextStep({ day: 3, slot: 'evening', totalDays: 3 })).toEqual({
      done: true,
      day: 3,
      slot: 'evening',
    });
  });

  it('throws for an unknown slot', () => {
    expect(() => getNextStep({ day: 1, slot: 'midnight', totalDays: 3 })).toThrow('Unknown slot');
  });
});
