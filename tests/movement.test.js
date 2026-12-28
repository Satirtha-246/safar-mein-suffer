import { describe, expect, it } from 'vitest';
import {
  findNearestStation,
  normalizeMoveInput,
  resolveCircleCollisions,
  stepPlayerMovement,
} from '../src/game/movement.js';

describe('movement', () => {
  it('normalizes diagonal input so length never exceeds 1', () => {
    const diag = normalizeMoveInput(1, 1);
    expect(diag.length).toBeCloseTo(1, 5);
    expect(Math.hypot(diag.dx, diag.dz)).toBeCloseTo(1, 5);
  });

  it('moves forward, clamps to hub bounds, and drains stamina on sprint', () => {
    const next = stepPlayerMovement(
      { x: 0, z: 0, yaw: 0, stamina: 100 },
      { dx: 1, dz: 0, sprint: true },
      0.2,
      { halfExtent: 10, obstacles: [] }
    );

    expect(next.x).toBeGreaterThan(1);
    expect(next.stamina).toBeLessThan(100);

    const clamped = stepPlayerMovement(
      { x: 9.2, z: 0, yaw: 0, stamina: 50 },
      { dx: 1, dz: 0, sprint: true },
      0.25,
      { halfExtent: 10, obstacles: [] }
    );
    expect(clamped.x).toBeLessThanOrEqual(9.45);
  });

  it('pushes players out of circular obstacles', () => {
    const pushed = resolveCircleCollisions(1, 0, 0.5, [{ x: 0, z: 0, radius: 1 }]);
    expect(Math.hypot(pushed.x, pushed.z)).toBeGreaterThanOrEqual(1.49);
  });

  it('finds the nearest station within interact radius', () => {
    const stations = [
      { id: 'far', x: 10, z: 10 },
      { id: 'near', x: 1.5, z: 0 },
    ];
    expect(findNearestStation({ x: 0, z: 0 }, stations, 2.5)?.id).toBe('near');
    expect(findNearestStation({ x: 0, z: 0 }, stations, 1)).toBeNull();
  });
});
