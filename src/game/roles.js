import { createRng } from './rng.js';

export const MVP_ROLE_IDS = ['leader', 'cashier', 'foodie', 'health-guard'];

/**
 * Normalize player input to an array of player IDs.
 * Accepts either player objects ({ id }) or raw string IDs.
 * @param {Array<{ id: string } | string>} players
 * @returns {string[]}
 */
function getPlayerIds(players) {
  return players.map((player) => (typeof player === 'string' ? player : player.id));
}

/**
 * Assign remaining unassigned roles to players who currently have the fewest roles.
 * @param {string[]} playerIds
 * @param {Record<string, string[]>} assignments
 * @param {string[]} remainingRoles
 * @param {{ shuffle: <T>(items: T[]) => T[] }} rng
 */
function fillRemainingRoles(playerIds, assignments, remainingRoles, rng) {
  const rolesQueue = rng.shuffle(remainingRoles);
  for (const roleId of rolesQueue) {
    const minCount = Math.min(...playerIds.map((id) => assignments[id].length));
    const eligible = playerIds.filter((id) => assignments[id].length === minCount);
    const chosenId = rng.shuffle(eligible)[0];
    assignments[chosenId].push(roleId);
  }
}

/**
 * Assign the 4 MVP roles to players using Auto, Choose, or Host mode.
 * Pure and deterministic for a given seed.
 * - With 1 player (single-player), that player receives all 4 MVP roles.
 * - With 2-3 players, extra roles are distributed so all 4 MVP roles are filled.
 * @param {Array<{ id: string } | string>} players
 * @param {'auto' | 'choose' | 'host'} [mode='auto']
 * @param {number | string} [seed=1]
 * @param {{
 *   rolePicks?: Record<string, string>,
 *   hostAssignments?: Record<string, string | string[]>
 * }} [options={}]
 * @returns {Record<string, string[]>}
 */
export function assignRoles(players, mode = 'auto', seed = 1, options = {}) {
  const playerIds = getPlayerIds(players);
  /** @type {Record<string, string[]>} */
  const assignments = {};

  if (playerIds.length === 0) {
    return assignments;
  }

  for (const id of playerIds) {
    assignments[id] = [];
  }

  if (playerIds.length === 1) {
    assignments[playerIds[0]] = [...MVP_ROLE_IDS];
    return assignments;
  }

  const rng = createRng(seed);
  const available = new Set(MVP_ROLE_IDS);

  if (mode === 'auto') {
    const shuffledPlayers = rng.shuffle(playerIds);
    const shuffledRoles = rng.shuffle(MVP_ROLE_IDS);
    shuffledRoles.forEach((roleId, index) => {
      const targetId = shuffledPlayers[index % shuffledPlayers.length];
      assignments[targetId].push(roleId);
      available.delete(roleId);
    });
    return assignments;
  }

  if (mode === 'choose') {
    const rolePicks = options.rolePicks ?? {};
    /** @type {Record<string, string[]>} */
    const claimantsByRole = {};

    for (const id of playerIds) {
      const picked = rolePicks[id];
      if (!available.has(picked)) {
        continue;
      }
      if (!claimantsByRole[picked]) {
        claimantsByRole[picked] = [];
      }
      claimantsByRole[picked].push(id);
    }

    for (const roleId of MVP_ROLE_IDS) {
      const claimants = claimantsByRole[roleId];
      if (!claimants || claimants.length === 0) {
        continue;
      }
      const winner = rng.shuffle(claimants)[0];
      assignments[winner].push(roleId);
      available.delete(roleId);
    }

    fillRemainingRoles(playerIds, assignments, [...available], rng);
    return assignments;
  }

  if (mode === 'host') {
    const hostAssignments = options.hostAssignments ?? {};
    for (const id of playerIds) {
      const raw = hostAssignments[id];
      const requested = Array.isArray(raw) ? raw : raw ? [raw] : [];
      for (const roleId of requested) {
        if (available.has(roleId)) {
          assignments[id].push(roleId);
          available.delete(roleId);
        }
      }
    }

    fillRemainingRoles(playerIds, assignments, [...available], rng);
    return assignments;
  }

  throw new Error(`Unknown role mode: ${mode}`);
}
