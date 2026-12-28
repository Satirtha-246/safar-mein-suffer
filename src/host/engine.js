import commonEvents from '../content/common.json' with { type: 'json' };
import darjeelingEvents from '../content/darjeeling.json' with { type: 'json' };
import destinations from '../content/destinations.json' with { type: 'json' };
import goaEvents from '../content/goa.json' with { type: 'json' };
import rescueEvents from '../content/rescue.json' with { type: 'json' };
import { claimHost, setRoomStatus, writePlayerRoles, writeState } from '../firebase/rooms.js';
import { getNextStep, pickNextChallenge } from '../game/events.js';
import {
  applyEffects,
  createInitialMeters,
  getStartingBudget,
  needsRescue,
} from '../game/meters.js';
import { applyRolePower } from '../game/powers.js';
import { createRng } from '../game/rng.js';
import { assignRoles } from '../game/roles.js';
import { resolveVote } from '../game/votes.js';

export const DISCONNECT_GRACE_MS = 30_000;

/**
 * Compute a deadline timestamp from a reference clock (use serverNow() in multiplayer
 * so skewed device clocks never cause jumping or early-expiring countdowns).
 * @param {number} nowMs
 * @param {number} durationMs
 * @returns {number}
 */
export function computeDeadline(nowMs, durationMs) {
  return Math.round(nowMs + durationMs);
}

/**
 * Return the combined event pool for a playable destination.
 * @param {string} destinationId
 */
export function getPoolForDestination(destinationId) {
  if (destinationId === 'goa') {
    return [...goaEvents, ...commonEvents];
  }
  return [...darjeelingEvents, ...commonEvents];
}

/**
 * Find a challenge object by ID in the destination pool.
 * @param {string} destinationId
 * @param {string | null} challengeId
 */
export function findChallengeById(destinationId, challengeId) {
  if (!challengeId) {
    return null;
  }
  return getPoolForDestination(destinationId).find((item) => item.id === challengeId) ?? null;
}

/**
 * Find the player UID that holds a specific role.
 * @param {Record<string, { roles?: Record<string, boolean> }>} players
 * @param {string} roleId
 * @returns {string | null}
 */
export function findPlayerWithRole(players = {}, roleId) {
  for (const [uid, player] of Object.entries(players)) {
    if (player.roles?.[roleId]) {
      return uid;
    }
  }
  return null;
}

/**
 * Return true when a player has been disconnected long enough for the host to act.
 * @param {{ connected?: boolean, lastSeen?: number }} player
 * @param {number} [now=Date.now()]
 * @returns {boolean}
 */
export function isPlayerTimedOutOffline(player, now = Date.now()) {
  if (player?.connected !== false) {
    return false;
  }
  if (typeof player.lastSeen !== 'number') {
    return false;
  }
  return now - player.lastSeen >= DISCONNECT_GRACE_MS;
}

/**
 * Check if the previous host disconnected and let a connected player safely claim host.
 * @param {string} code
 * @param {Record<string, any>} room
 * @param {string} myUid
 * @returns {Promise<boolean>}
 */
export async function maybeTakeOverHost(code, room, myUid) {
  const hostId = room?.meta?.hostId;
  if (!hostId || hostId === myUid) {
    return false;
  }
  const players = room?.players ?? {};
  const hostPlayer = players[hostId];
  const amIConnectedMember = Boolean(players[myUid] && players[myUid].connected !== false);

  if (amIConnectedMember && hostPlayer?.connected === false) {
    return claimHost(code, hostId);
  }
  return false;
}

/**
 * Start the Discussion zone phase (host only).
 * @param {string} code
 * @param {Record<string, any>} room
 * @param {number} [nowMs=Date.now()]
 */
export async function startDiscussion(code, room, nowMs = Date.now()) {
  const minutes = room?.settings?.discussionTime ?? 3;
  await setRoomStatus(code, 'playing');
  await writeState(code, {
    phase: 'discussion',
    deadline: computeDeadline(nowMs, minutes * 60_000),
    usedIds: [],
    history: [],
    powersUsed: {},
    rescueId: null,
    endedEarlyReason: null,
  });
}

/**
 * Lock discussion votes, assign roles, pick destination, and move to Role Reveal.
 * @param {string} code
 * @param {Record<string, any>} room
 */
export async function lockDiscussionAndReveal(code, room) {
  const settings = room?.settings ?? {};
  const players = room?.players ?? {};
  const playerIds = Object.keys(players);
  const seed = room?.state?.seed ?? Date.now();

  const playableIds = destinations.filter((d) => d.playable).map((d) => d.id);
  const destVote = resolveVote({
    votesByUid: settings.destinationMode === 'random' ? {} : (room?.votes?.destination ?? {}),
    validOptionIds: playableIds,
    leaderUid: settings.destinationMode === 'host' ? room?.meta?.hostId : null,
    seed: `${seed}-destination`,
  });
  const destinationId = destVote.winner ?? 'darjeeling';
  const destCard = destinations.find((d) => d.id === destinationId) ?? destinations[0];

  const assigned = assignRoles(playerIds, settings.roleMode ?? 'auto', `${seed}-roles`, {
    rolePicks: room?.rolePicks ?? {},
  });

  await writePlayerRoles(code, assigned);

  const startingBudget = getStartingBudget(destCard.budget, settings.budget ?? 'normal');
  const meters = createInitialMeters(destCard.budget, settings.budget ?? 'normal');

  await writeState(code, {
    phase: 'reveal',
    destination: destinationId,
    startingBudget,
    ...meters,
    day: 1,
    slot: 'morning',
    challengeId: null,
    roundId: null,
    deadline: null,
    usedIds: [],
    history: [],
    powersUsed: {},
    rescueId: null,
    endedEarlyReason: null,
  });
}

/**
 * Begin Day 1 Morning inside the multiplayer journey (host only).
 * @param {string} code
 * @param {Record<string, any>} room
 * @param {number} [nowMs=Date.now()]
 */
export async function startJourney(code, room, nowMs = Date.now()) {
  const destination = room?.state?.destination ?? 'darjeeling';
  const seed = room?.state?.seed ?? 1;
  const rng = createRng(`${seed}-d1-morning`);
  const pool = getPoolForDestination(destination);
  const challenge = pickNextChallenge(pool, { slot: 'morning', usedIds: [], rng });
  const turnSeconds = room?.settings?.timer ?? 45;

  await writeState(code, {
    phase: challenge ? 'journey' : 'report',
    day: 1,
    slot: 'morning',
    challengeId: challenge?.id ?? null,
    roundId: 'd1-morning',
    usedIds: challenge ? [challenge.id] : [],
    deadline: challenge ? computeDeadline(nowMs, turnSeconds * 1000) : null,
  });
}

/**
 * Resolve the current challenge vote, update meters, and advance or trigger rescue.
 * @param {string} code
 * @param {Record<string, any>} room
 * @param {number} [nowMs=Date.now()]
 */
export async function resolveCurrentEvent(code, room, nowMs = Date.now()) {
  const state = room?.state ?? {};
  const destination = state.destination ?? 'darjeeling';
  const challenge = findChallengeById(destination, state.challengeId);
  if (!challenge) {
    return;
  }

  const roundId = state.roundId ?? `d${state.day}-${state.slot}`;
  const votesByUid = room?.votes?.[roundId] ?? {};
  const leaderUid = findPlayerWithRole(room?.players, 'leader');

  const voteResult = resolveVote({
    votesByUid,
    validOptionIds: challenge.options.map((opt) => opt.id),
    leaderUid,
    seed: `${state.seed ?? 1}-${roundId}`,
  });

  const chosenOption =
    challenge.options.find((opt) => opt.id === voteResult.winner) ?? challenge.options[0];
  const updatedMeters = applyEffects(
    {
      money: state.money ?? 0,
      energy: state.energy ?? 0,
      fun: state.fun ?? 0,
      friendship: state.friendship ?? 0,
    },
    chosenOption.effects
  );

  const nextHistory = [
    ...(state.history ?? []),
    {
      day: state.day,
      slot: state.slot,
      challengeText: challenge.text,
      choiceLabel: chosenOption.label,
    },
  ];

  if (needsRescue(updatedMeters)) {
    const trigger = updatedMeters.money <= 0 ? 'money' : 'energy';
    const rescue = rescueEvents.find((item) => item.trigger === trigger) ?? rescueEvents[0];
    await writeState(code, {
      ...updatedMeters,
      phase: 'rescue',
      rescueId: rescue.id,
      history: nextHistory,
      deadline: null,
    });
    return;
  }

  const totalDays = room?.settings?.days ?? 3;
  const nextStep = getNextStep({ day: state.day, slot: state.slot, totalDays });
  if (nextStep.done) {
    await setRoomStatus(code, 'ended');
    await writeState(code, {
      ...updatedMeters,
      phase: 'report',
      history: nextHistory,
      deadline: null,
      rescueId: null,
    });
    return;
  }

  const pool = getPoolForDestination(destination);
  const usedIds = state.usedIds ?? [];
  const nextRoundId = `d${nextStep.day}-${nextStep.slot}`;
  const rng = createRng(`${state.seed ?? 1}-${nextRoundId}`);
  const nextChallenge = pickNextChallenge(pool, { slot: nextStep.slot, usedIds, rng });

  if (!nextChallenge) {
    await setRoomStatus(code, 'ended');
    await writeState(code, {
      ...updatedMeters,
      phase: 'report',
      history: nextHistory,
      deadline: null,
    });
    return;
  }

  const turnSeconds = room?.settings?.timer ?? 45;
  await writeState(code, {
    ...updatedMeters,
    phase: 'journey',
    day: nextStep.day,
    slot: nextStep.slot,
    challengeId: nextChallenge.id,
    roundId: nextRoundId,
    usedIds: [...usedIds, nextChallenge.id],
    history: nextHistory,
    deadline: computeDeadline(nowMs, turnSeconds * 1000),
    rescueId: null,
  });
}

/**
 * Resolve a Rescue Challenge choice (host only).
 * @param {string} code
 * @param {Record<string, any>} room
 * @param {{ id: string, label: string, pass: boolean, effects: Record<string, number> }} option
 * @param {number} [nowMs=Date.now()]
 */
export async function resolveRescueChoice(code, room, option, nowMs = Date.now()) {
  const state = room?.state ?? {};
  const updatedMeters = applyEffects(
    {
      money: state.money ?? 0,
      energy: state.energy ?? 0,
      fun: state.fun ?? 0,
      friendship: state.friendship ?? 0,
    },
    option.effects
  );

  if (!option.pass) {
    await setRoomStatus(code, 'ended');
    await writeState(code, {
      ...updatedMeters,
      phase: 'report',
      rescueId: null,
      deadline: null,
      endedEarlyReason: 'The rescue challenge failed, so the trip ended early.',
    });
    return;
  }

  const totalDays = room?.settings?.days ?? 3;
  const nextStep = getNextStep({ day: state.day, slot: state.slot, totalDays });
  if (nextStep.done) {
    await setRoomStatus(code, 'ended');
    await writeState(code, {
      ...updatedMeters,
      phase: 'report',
      rescueId: null,
      deadline: null,
    });
    return;
  }

  const pool = getPoolForDestination(state.destination ?? 'darjeeling');
  const nextRoundId = `d${nextStep.day}-${nextStep.slot}`;
  const rng = createRng(`${state.seed ?? 1}-${nextRoundId}`);
  const nextChallenge = pickNextChallenge(pool, {
    slot: nextStep.slot,
    usedIds: state.usedIds ?? [],
    rng,
  });

  if (!nextChallenge) {
    await setRoomStatus(code, 'ended');
    await writeState(code, {
      ...updatedMeters,
      phase: 'report',
      rescueId: null,
      deadline: null,
    });
    return;
  }

  const turnSeconds = room?.settings?.timer ?? 45;
  await writeState(code, {
    ...updatedMeters,
    phase: 'journey',
    day: nextStep.day,
    slot: nextStep.slot,
    challengeId: nextChallenge.id,
    roundId: nextRoundId,
    usedIds: [...(state.usedIds ?? []), nextChallenge.id],
    rescueId: null,
    deadline: computeDeadline(nowMs, turnSeconds * 1000),
  });
}

/**
 * Activate a once-per-day role power (host applies the update).
 * @param {string} code
 * @param {Record<string, any>} room
 * @param {string} roleId
 * @returns {Promise<boolean>}
 */
export async function triggerRolePower(code, room, roleId) {
  const state = room?.state ?? {};
  const result = applyRolePower({
    meters: {
      money: state.money ?? 0,
      energy: state.energy ?? 0,
      fun: state.fun ?? 0,
      friendship: state.friendship ?? 0,
    },
    powersUsed: state.powersUsed ?? {},
    roleId,
    day: state.day ?? 1,
  });

  if (!result) {
    return false;
  }

  await writeState(code, {
    ...result.meters,
    powersUsed: result.powersUsed,
  });
  return true;
}

/**
 * Find the active rescue challenge object if in rescue phase.
 * @param {string | null} rescueId
 */
export function getRescueById(rescueId) {
  if (!rescueId) {
    return null;
  }
  return rescueEvents.find((item) => item.id === rescueId) ?? null;
}
