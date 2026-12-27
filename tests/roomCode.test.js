import { describe, expect, it } from 'vitest';
import {
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from '../src/game/roomCode.js';

describe('roomCode', () => {
  it('generates deterministic 6-character codes without confusing letters', () => {
    const codeA = generateRoomCode('seed-123');
    const codeB = generateRoomCode('seed-123');

    expect(codeA).toBe(codeB);
    expect(codeA).toHaveLength(ROOM_CODE_LENGTH);
    expect(isValidRoomCode(codeA)).toBe(true);
    for (const ch of codeA) {
      expect(ROOM_CODE_ALPHABET).toContain(ch);
      expect('0O1IL').not.toContain(ch);
    }
  });

  it('normalizes spaces and lowercase letters', () => {
    expect(normalizeRoomCode('  ab23cd  ')).toBe('AB23CD');
  });

  it('rejects wrong lengths or forbidden characters', () => {
    expect(isValidRoomCode('ABC23')).toBe(false);
    expect(isValidRoomCode('ABC2345')).toBe(false);
    expect(isValidRoomCode('ABC0O1')).toBe(false);
    expect(isValidRoomCode('ABC-23')).toBe(false);
  });
});
