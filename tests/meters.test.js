import { describe, expect, it } from 'vitest';
import {
  applyEffects,
  canAffordOption,
  createInitialMeters,
  getStartingBudget,
  needsRescue,
} from '../src/game/meters.js';

describe('meters', () => {
  it('calculates starting budgets for tight, normal and rich modes', () => {
    expect(getStartingBudget(12000, 'tight')).toBe(8000);
    expect(getStartingBudget(12000, 'normal')).toBe(12000);
    expect(getStartingBudget(12000, 'rich')).toBe(18000);
  });

  it('creates initial meters matching the GDD defaults', () => {
    expect(createInitialMeters(12000, 'normal')).toEqual({
      money: 12000,
      energy: 100,
      fun: 50,
      friendship: 70,
    });
  });

  it('applies effects without mutating the original state and preserves extra fields', () => {
    const state = { day: 1, money: 5000, energy: 80, fun: 50, friendship: 70 };
    const updated = applyEffects(state, { money: -600, energy: -10, fun: 15, friendship: -5 });

    expect(state).toEqual({ day: 1, money: 5000, energy: 80, fun: 50, friendship: 70 });
    expect(updated).toEqual({ day: 1, money: 4400, energy: 70, fun: 65, friendship: 65 });
  });

  it('clamps money at 0+ and other meters to 0-100', () => {
    const start = { money: 500, energy: 95, fun: 5, friendship: 10 };
    const updated = applyEffects(start, { money: -900, energy: 25, fun: -30, friendship: 150 });

    expect(updated).toEqual({ money: 0, energy: 100, fun: 0, friendship: 100 });
  });

  it('checks whether the team can afford an option', () => {
    expect(canAffordOption({ money: 500 }, { effects: { money: -500 } })).toBe(true);
    expect(canAffordOption({ money: 500 }, { effects: { money: -501 } })).toBe(false);
    expect(canAffordOption({ money: 0 }, { effects: { money: 0 } })).toBe(true);
  });

  it('detects when rescue is needed', () => {
    expect(needsRescue({ money: 0, energy: 50 })).toBe(true);
    expect(needsRescue({ money: 100, energy: 0 })).toBe(true);
    expect(needsRescue({ money: 100, energy: 10 })).toBe(false);
  });
});
