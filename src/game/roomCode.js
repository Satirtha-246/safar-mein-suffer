import { createRng } from './rng.js';

export const ROOM_CODE_LENGTH = 6;
// Omits easily confused characters: 0, O, 1, I, L
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Normalize a user-typed room code (trim whitespace and uppercase).
 * @param {string} rawCode
 * @returns {string}
 */
export function normalizeRoomCode(rawCode) {
  return String(rawCode ?? '')
    .trim()
    .toUpperCase();
}

/**
 * Return true if the room code has 6 valid characters from the allowed alphabet.
 * @param {string} rawCode
 * @returns {boolean}
 */
export function isValidRoomCode(rawCode) {
  const code = normalizeRoomCode(rawCode);
  if (code.length !== ROOM_CODE_LENGTH) {
    return false;
  }
  for (let i = 0; i < code.length; i += 1) {
    if (!ROOM_CODE_ALPHABET.includes(code[i])) {
      return false;
    }
  }
  return true;
}

/**
 * Generate a 6-character room code using a seeded RNG.
 * @param {number | string} seed
 * @returns {string}
 */
export function generateRoomCode(seed) {
  const rng = createRng(seed);
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const index = rng.int(0, ROOM_CODE_ALPHABET.length - 1);
    code += ROOM_CODE_ALPHABET[index];
  }
  return code;
}
