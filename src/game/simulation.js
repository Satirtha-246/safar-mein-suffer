import { DIFFICULTY_PRESETS, MOVEMENT_CONFIG } from './constants.js';
import { stepPlayerMovement } from './movement.js';

/**
 * Pure simulation step shared by solo mode, local 3D/2D renderers,
 * and future authoritative server rooms.
 * Does not mutate input state.
 * @param {{
 *   phase: string,
 *   difficulty?: 'chill' | 'normal' | 'survival',
 *   clockRemainingMs: number,
 *   halfExtent?: number,
 *   obstacles?: Array<{ x: number, z: number, radius: number }>,
 *   players: Record<string, {
 *     x: number, z: number, yaw: number, stamina: number, speed?: number, connected?: boolean
 *   }>
 * }} state
 * @param {Record<string, { dx?: number, dz?: number, sprint?: boolean }>} inputsByUid
 * @param {number} dtSeconds
 * @returns {typeof state}
 */
export function stepSimulation(state, inputsByUid = {}, dtSeconds = 0) {
  if (state.phase !== 'day_active') {
    return state;
  }

  const safeDt = Math.max(0, Math.min(0.25, Number(dtSeconds) || 0));
  const preset = DIFFICULTY_PRESETS[state.difficulty] ?? DIFFICULTY_PRESETS.normal;
  const world = {
    halfExtent: state.halfExtent ?? MOVEMENT_CONFIG.defaultHalfExtent,
    obstacles: state.obstacles ?? [],
    drainMultiplier: preset.drainMultiplier,
  };

  /** @type {typeof state.players} */
  const nextPlayers = {};
  for (const [uid, player] of Object.entries(state.players ?? {})) {
    if (player.connected === false) {
      nextPlayers[uid] = { ...player, speed: 0 };
      continue;
    }

    const input = inputsByUid[uid] ?? {};
    const moved = stepPlayerMovement(player, input, safeDt, world);
    nextPlayers[uid] = {
      ...player,
      ...moved,
    };
  }

  const clockRemainingMs = Math.max(0, Math.round(state.clockRemainingMs - safeDt * 1000));
  const nextPhase = clockRemainingMs === 0 ? 'evening_camp' : state.phase;

  return {
    ...state,
    phase: nextPhase,
    clockRemainingMs,
    players: nextPlayers,
  };
}
