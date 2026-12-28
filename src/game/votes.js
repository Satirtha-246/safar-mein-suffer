import { createRng } from './rng.js';

/**
 * Count how many valid votes each option received.
 * @param {Record<string, string>} votesByUid
 * @param {string[]} validOptionIds
 * @returns {Record<string, number>}
 */
export function tallyVotes(votesByUid = {}, validOptionIds = []) {
  const valid = new Set(validOptionIds);
  /** @type {Record<string, number>} */
  const counts = {};

  for (const id of validOptionIds) {
    counts[id] = 0;
  }

  for (const choice of Object.values(votesByUid)) {
    if (valid.has(choice)) {
      counts[choice] = (counts[choice] ?? 0) + 1;
    }
  }

  return counts;
}

/**
 * Resolve a vote with deterministic tie-breaking.
 * - Trip vote ties (no leaderUid passed): seeded random draw among tied options.
 * - Journey morning vote ties (leaderUid passed): Leader's choice breaks tie if in the tied set.
 * - No valid votes: Leader's choice if valid, otherwise seeded random option.
 * @param {{
 *   votesByUid?: Record<string, string>,
 *   validOptionIds: string[],
 *   leaderUid?: string | null,
 *   seed?: number | string
 * }} input
 * @returns {{ winner: string | null, wasTie: boolean, brokenBy: 'majority' | 'leader' | 'random' | 'none' }}
 */
export function resolveVote({ votesByUid = {}, validOptionIds, leaderUid = null, seed = 1 }) {
  if (validOptionIds.length === 0) {
    return { winner: null, wasTie: false, brokenBy: 'none' };
  }

  const rng = createRng(seed);
  const counts = tallyVotes(votesByUid, validOptionIds);
  const maxVotes = Math.max(...Object.values(counts));

  if (maxVotes === 0) {
    const leaderVote = leaderUid ? votesByUid[leaderUid] : null;
    if (leaderVote && validOptionIds.includes(leaderVote)) {
      return { winner: leaderVote, wasTie: false, brokenBy: 'leader' };
    }
    return {
      winner: rng.pick(validOptionIds) ?? validOptionIds[0],
      wasTie: false,
      brokenBy: 'random',
    };
  }

  const leaders = validOptionIds.filter((id) => counts[id] === maxVotes);
  if (leaders.length === 1) {
    return { winner: leaders[0], wasTie: false, brokenBy: 'majority' };
  }

  const leaderVote = leaderUid ? votesByUid[leaderUid] : null;
  if (leaderVote && leaders.includes(leaderVote)) {
    return { winner: leaderVote, wasTie: true, brokenBy: 'leader' };
  }

  return {
    winner: rng.pick(leaders) ?? leaders[0],
    wasTie: true,
    brokenBy: 'random',
  };
}
