export const SLOTS = ['morning', 'afternoon', 'evening'];

/**
 * Pick the next challenge for a given time slot without repeating used items.
 * Prefers items not listed in seenIds, falling back to unused seen items if needed.
 * @template {{ id: string, slot: string }} T
 * @param {T[]} challenges
 * @param {{
 *   slot: 'morning' | 'afternoon' | 'evening',
 *   usedIds?: string[],
 *   seenIds?: string[],
 *   rng: { pick: <U>(items: U[]) => U | undefined }
 * }} options
 * @returns {T | null}
 */
export function pickNextChallenge(challenges, { slot, usedIds = [], seenIds = [], rng }) {
  const used = new Set(usedIds);
  const seen = new Set(seenIds);

  const unusedForSlot = challenges.filter(
    (challenge) => challenge.slot === slot && !used.has(challenge.id)
  );
  if (unusedForSlot.length === 0) {
    return null;
  }

  const unseen = unusedForSlot.filter((challenge) => !seen.has(challenge.id));
  const pool = unseen.length > 0 ? unseen : unusedForSlot;
  return rng.pick(pool) ?? null;
}

/**
 * Move from the current day/slot to the next one, or signal that the trip is done.
 * @param {{
 *   day: number,
 *   slot: 'morning' | 'afternoon' | 'evening',
 *   totalDays?: number
 * }} current
 * @returns {{ done: boolean, day: number, slot: 'morning' | 'afternoon' | 'evening' }}
 */
export function getNextStep({ day, slot, totalDays = 3 }) {
  const slotIndex = SLOTS.indexOf(slot);
  if (slotIndex === -1) {
    throw new Error(`Unknown slot: ${slot}`);
  }

  if (slotIndex < SLOTS.length - 1) {
    return {
      done: false,
      day,
      slot: SLOTS[slotIndex + 1],
    };
  }

  if (day < totalDays) {
    return {
      done: false,
      day: day + 1,
      slot: SLOTS[0],
    };
  }

  return {
    done: true,
    day,
    slot,
  };
}
