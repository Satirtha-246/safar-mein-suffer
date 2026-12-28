import { describe, expect, it } from 'vitest';
import { stepSimulation } from '../src/game/simulation.js';

describe('v2 simulation reducer', () => {
  it('leaves state untouched outside day_active phase', () => {
    const state = { phase: 'lobby', clockRemainingMs: 10000, players: {} };
    expect(stepSimulation(state, {}, 0.1)).toBe(state);
  });

  it('moves connected players, skips offline players, and advances the clock', () => {
    const state = {
      phase: 'day_active',
      difficulty: 'normal',
      clockRemainingMs: 1000,
      halfExtent: 20,
      obstacles: [],
      players: {
        u1: { x: 0, z: 0, yaw: 0, stamina: 100, connected: true },
        u2: { x: 5, z: 5, yaw: 0, stamina: 80, connected: false },
      },
    };

    const next = stepSimulation(state, { u1: { dx: 1, dz: 0 }, u2: { dx: -1, dz: 0 } }, 0.2);

    expect(next.players.u1.x).toBeGreaterThan(0);
    expect(next.players.u2.x).toBe(5);
    expect(next.clockRemainingMs).toBe(800);
    expect(state.players.u1.x).toBe(0);
  });

  it('transitions to evening_camp when the day clock reaches zero', () => {
    const state = {
      phase: 'day_active',
      clockRemainingMs: 100,
      players: { u1: { x: 0, z: 0, yaw: 0, stamina: 100, connected: true } },
    };

    const next = stepSimulation(state, {}, 0.2);
    expect(next.clockRemainingMs).toBe(0);
    expect(next.phase).toBe('evening_camp');
  });
});
