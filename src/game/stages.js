/**
 * Pure server-synced team stage definitions for the 8-stage Darjeeling journey
 * defined in docs/JOURNEY_PLAN.md (~20 min total).
 * Zero DOM, zero Firebase, zero Math.random().
 */
export const JOURNEY_STAGES = [
  { id: 'planning-room', order: 1, label: 'Planning Room', minutes: 3 },
  { id: 'ticket-counter', order: 2, label: 'Ticket Counter', minutes: 1 },
  { id: 'sealdah-station', order: 3, label: 'Sealdah Station', minutes: 2 },
  { id: 'night-train', order: 4, label: 'Night Train to NJP', minutes: 2 },
  { id: 'hill-climb', order: 5, label: 'NJP to Darjeeling Climb', minutes: 4 },
  { id: 'stay', order: 6, label: 'Homestay Check-in', minutes: 1 },
  { id: 'darjeeling', order: 7, label: 'Darjeeling Tasks', minutes: 6 },
  { id: 'return-report', order: 8, label: 'Return & Trip Report', minutes: 1 },
];

export const STAGE_IDS = JOURNEY_STAGES.map((s) => s.id);
export const STAGE_BY_ID = Object.fromEntries(JOURNEY_STAGES.map((s) => [s.id, s]));

export const TRANSFORM_SYNC_CONFIG = {
  minIntervalMs: 120, // ~8 Hz cap to protect Firebase RTDB bandwidth on 4G
  minMoveMeters: 0.08,
  minTurnRadians: 0.06,
  maxCoordAbs: 600,
};

/**
 * Return true if the stage ID belongs to the Journey Plan sequence.
 * @param {string} stageId
 * @returns {boolean}
 */
export function isValidStage(stageId) {
  return typeof stageId === 'string' && Object.hasOwn(STAGE_BY_ID, stageId);
}

/**
 * Look up stage metadata, falling back to 'planning-room' if unknown.
 * @param {string} stageId
 */
export function getStageMeta(stageId) {
  return STAGE_BY_ID[stageId] ?? STAGE_BY_ID['planning-room'];
}

/**
 * Return the next stage ID in the journey, or null after the final stage.
 * @param {string} currentStageId
 * @returns {string | null}
 */
export function getNextStage(currentStageId) {
  const idx = STAGE_IDS.indexOf(currentStageId);
  if (idx < 0 || idx >= STAGE_IDS.length - 1) {
    return null;
  }
  return STAGE_IDS[idx + 1];
}

/**
 * Clamp and quantize a player's 3D transform packet for compact RTDB sync.
 * @param {{ x: number, z: number, yaw: number }} pos
 * @returns {{ x: number, z: number, yaw: number }}
 */
export function quantizeTransform(pos) {
  const limit = TRANSFORM_SYNC_CONFIG.maxCoordAbs;
  const clamp = (v) => Math.max(-limit, Math.min(limit, Number.isFinite(v) ? v : 0));
  return {
    x: Math.round(clamp(pos.x) * 20) / 20,
    z: Math.round(clamp(pos.z) * 20) / 20,
    yaw: Math.round((Number.isFinite(pos.yaw) ? pos.yaw : 0) * 100) / 100,
  };
}

/**
 * Rate-limit and dead-band filter for outgoing 3D multiplayer position sync.
 * Sends only when >= minIntervalMs elapsed AND the player moved or turned meaningfully.
 * @param {{ x: number, z: number, yaw: number } | null} prevSent
 * @param {{ x: number, z: number, yaw: number }} nextPos
 * @param {number} nowMs
 * @param {number} lastSentMs
 * @returns {boolean}
 */
export function shouldSendTransform(prevSent, nextPos, nowMs, lastSentMs) {
  if (nowMs - lastSentMs < TRANSFORM_SYNC_CONFIG.minIntervalMs) {
    return false;
  }
  if (!prevSent) {
    return true;
  }
  const dist = Math.hypot(nextPos.x - prevSent.x, nextPos.z - prevSent.z);
  const turn = Math.abs(nextPos.yaw - prevSent.yaw);
  return (
    dist >= TRANSFORM_SYNC_CONFIG.minMoveMeters || turn >= TRANSFORM_SYNC_CONFIG.minTurnRadians
  );
}
