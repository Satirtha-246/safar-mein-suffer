import { describe, expect, it } from 'vitest';
import {
  getNextStage,
  getStageMeta,
  isValidStage,
  JOURNEY_STAGES,
  quantizeTransform,
  shouldSendTransform,
} from '../src/game/stages.js';

describe('journey stages and 3D transform sync helpers', () => {
  it('defines the 8 sequential Darjeeling journey stages totaling ~20 minutes', () => {
    expect(JOURNEY_STAGES).toHaveLength(8);
    const totalMinutes = JOURNEY_STAGES.reduce((sum, s) => sum + s.minutes, 0);
    expect(totalMinutes).toBe(20);
    expect(isValidStage('planning-room')).toBe(true);
    expect(isValidStage('darjeeling')).toBe(true);
    expect(isValidStage('goa')).toBe(false);
    expect(getNextStage('planning-room')).toBe('ticket-counter');
    expect(getNextStage('return-report')).toBeNull();
    expect(getStageMeta('unknown').id).toBe('planning-room');
  });

  it('quantizes and clamps player transforms cleanly within +/-600 m bounds', () => {
    expect(quantizeTransform({ x: 12.34, z: -9.87, yaw: 1.567 })).toEqual({
      x: 12.35,
      z: -9.85,
      yaw: 1.57,
    });
    expect(quantizeTransform({ x: 9999, z: -9999, yaw: 0 })).toEqual({
      x: 600,
      z: -600,
      yaw: 0,
    });
  });

  it('rate-limits transform updates and skips tiny jitter below dead-band', () => {
    const first = { x: 0, z: 0, yaw: 0 };
    expect(shouldSendTransform(null, first, 1000, 0)).toBe(true);
    // Too soon (< 120 ms)
    expect(shouldSendTransform(first, { x: 5, z: 0, yaw: 0 }, 1080, 1000)).toBe(false);
    // Enough time elapsed, but negligible jitter
    expect(shouldSendTransform(first, { x: 0.02, z: 0.02, yaw: 0.01 }, 1200, 1000)).toBe(false);
    // Meaningful move after interval
    expect(shouldSendTransform(first, { x: 0.5, z: 0, yaw: 0 }, 1200, 1000)).toBe(true);
    // Meaningful turn after interval
    expect(shouldSendTransform(first, { x: 0, z: 0, yaw: 0.2 }, 1200, 1000)).toBe(true);
  });
});
