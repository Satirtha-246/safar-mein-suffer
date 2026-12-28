import { describe, expect, it } from 'vitest';
import { applyRolePower } from '../src/game/powers.js';

describe('role powers', () => {
  it('applies a role power once per day and blocks reuse on the same day', () => {
    const start = { money: 4000, energy: 70, fun: 50, friendship: 60 };
    const firstUse = applyRolePower({
      meters: start,
      powersUsed: {},
      roleId: 'health-guard',
      day: 1,
    });

    expect(firstUse).not.toBeNull();
    expect(firstUse?.meters.energy).toBe(85);

    const secondUseSameDay = applyRolePower({
      meters: firstUse.meters,
      powersUsed: firstUse.powersUsed,
      roleId: 'health-guard',
      day: 1,
    });
    expect(secondUseSameDay).toBeNull();

    const nextDayUse = applyRolePower({
      meters: firstUse.meters,
      powersUsed: firstUse.powersUsed,
      roleId: 'health-guard',
      day: 2,
    });
    expect(nextDayUse).not.toBeNull();
    expect(nextDayUse?.meters.energy).toBe(100);
  });

  it('returns null for an unknown role id', () => {
    const result = applyRolePower({
      meters: { money: 1000, energy: 50, fun: 50, friendship: 50 },
      roleId: 'unknown-role',
      day: 1,
    });
    expect(result).toBeNull();
  });
});
