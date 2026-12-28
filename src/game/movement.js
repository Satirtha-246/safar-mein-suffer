import { MOVEMENT_CONFIG } from './constants.js';

/**
 * Clamp a number into [min, max].
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Normalize a 2D input vector so diagonals never move faster than straight lines.
 * @param {number} dx
 * @param {number} dz
 * @returns {{ dx: number, dz: number, length: number }}
 */
export function normalizeMoveInput(dx, dz) {
  const safeX = Number.isFinite(dx) ? dx : 0;
  const safeZ = Number.isFinite(dz) ? dz : 0;
  const length = Math.hypot(safeX, safeZ);
  if (length <= 1e-6) {
    return { dx: 0, dz: 0, length: 0 };
  }
  const scale = length > 1 ? 1 / length : 1;
  return { dx: safeX * scale, dz: safeZ * scale, length: Math.min(1, length) };
}

/**
 * Push a circular player out of circular obstacles cleanly.
 * @param {number} x
 * @param {number} z
 * @param {number} radius
 * @param {Array<{ x: number, z: number, radius: number }>} obstacles
 * @returns {{ x: number, z: number }}
 */
export function resolveCircleCollisions(x, z, radius, obstacles = []) {
  let nextX = x;
  let nextZ = z;

  for (const obs of obstacles) {
    const obsRadius = obs.radius ?? 0;
    const minDist = radius + obsRadius;
    const deltaX = nextX - obs.x;
    const deltaZ = nextZ - obs.z;
    const dist = Math.hypot(deltaX, deltaZ);

    if (dist < minDist) {
      if (dist < 1e-5) {
        nextX += minDist;
      } else {
        const push = minDist - dist;
        nextX += (deltaX / dist) * push;
        nextZ += (deltaZ / dist) * push;
      }
    }
  }

  return { x: nextX, z: nextZ };
}

/**
 * Move one player forward by dt seconds inside hub bounds with obstacle collision.
 * Pure helper shared by browser 3D, 2D fallback, and future authoritative server.
 * @param {{ x: number, z: number, yaw: number, stamina: number }} player
 * @param {{ dx?: number, dz?: number, sprint?: boolean }} input
 * @param {number} dt
 * @param {{
 *   halfExtent?: number,
 *   obstacles?: Array<{ x: number, z: number, radius: number }>,
 *   drainMultiplier?: number
 * }} [world={}]
 * @returns {{ x: number, z: number, yaw: number, stamina: number, speed: number }}
 */
export function stepPlayerMovement(player, input = {}, dt = 0, world = {}) {
  const safeDt = clamp(dt, 0, 0.25);
  const halfExtent = world.halfExtent ?? MOVEMENT_CONFIG.defaultHalfExtent;
  const drainMultiplier = world.drainMultiplier ?? 1;
  const radius = MOVEMENT_CONFIG.playerRadius;

  const move = normalizeMoveInput(input.dx ?? 0, input.dz ?? 0);
  const isMoving = move.length > 0.05;
  const isSprinting = Boolean(input.sprint) && isMoving && (player.stamina ?? 0) > 5;

  let speed = 0;
  if (isMoving) {
    if ((player.stamina ?? 0) <= 0) {
      speed = MOVEMENT_CONFIG.exhaustedSpeed;
    } else {
      speed = isSprinting ? MOVEMENT_CONFIG.sprintSpeed : MOVEMENT_CONFIG.baseSpeed;
    }
  }

  const rawX = player.x + move.dx * speed * safeDt;
  const rawZ = player.z + move.dz * speed * safeDt;
  const collided = resolveCircleCollisions(rawX, rawZ, radius, world.obstacles ?? []);

  const limit = Math.max(1, halfExtent - radius);
  const x = Math.round(clamp(collided.x, -limit, limit) * 20) / 20;
  const z = Math.round(clamp(collided.z, -limit, limit) * 20) / 20;
  const yaw = isMoving ? Math.atan2(move.dx, move.dz) : (player.yaw ?? 0);

  let stamina = player.stamina ?? 100;
  if (isSprinting) {
    stamina -= MOVEMENT_CONFIG.sprintDrainPerSec * drainMultiplier * safeDt;
  } else if (isMoving) {
    stamina -= MOVEMENT_CONFIG.staminaDrainPerSec * drainMultiplier * safeDt;
  }
  stamina = clamp(Math.round(stamina * 10) / 10, 0, 100);

  return { x, z, yaw, stamina, speed };
}

/**
 * Find the nearest interactable station within interactRadius.
 * @template {{ id: string, x: number, z: number, radius?: number }} T
 * @param {{ x: number, z: number }} player
 * @param {T[]} stations
 * @param {number} [maxDistance=MOVEMENT_CONFIG.interactRadius]
 * @returns {T | null}
 */
export function findNearestStation(
  player,
  stations = [],
  maxDistance = MOVEMENT_CONFIG.interactRadius
) {
  let nearest = null;
  let bestDist = maxDistance;

  for (const station of stations) {
    const dist = Math.hypot(player.x - station.x, player.z - station.z) - (station.radius ?? 0);
    if (dist <= bestDist) {
      bestDist = dist;
      nearest = station;
    }
  }

  return nearest;
}
