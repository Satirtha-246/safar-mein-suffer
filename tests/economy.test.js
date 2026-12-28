import { describe, expect, it } from 'vitest';
import {
  calculateStartingEconomy,
  calculateV2Score,
  resolveVendorAction,
} from '../src/game/economy.js';

describe('v2 economy', () => {
  it('deducts upfront planning cost based on difficulty preset', () => {
    const normal = calculateStartingEconomy(12000, 'normal');
    expect(normal.grossBudget).toBe(12000);
    expect(normal.planningCost).toBe(5400);
    expect(normal.dayOneMoney).toBe(6600);

    const chill = calculateStartingEconomy(12000, 'chill');
    expect(chill.dayOneMoney).toBeGreaterThan(normal.dayOneMoney);

    const survival = calculateStartingEconomy(12000, 'survival');
    expect(survival.dayOneMoney).toBeLessThan(normal.dayOneMoney);
  });

  it('rewards vetoing a scam and penalizes approving one', () => {
    const vetoScam = resolveVendorAction({
      money: 5000,
      friendship: 60,
      price: 1000,
      flaggedScam: true,
      action: 'veto',
    });
    expect(vetoScam.money).toBe(5000);
    expect(vetoScam.friendship).toBe(68);

    const approvedScam = resolveVendorAction({
      money: 5000,
      friendship: 60,
      price: 1000,
      flaggedScam: true,
      action: 'approve',
    });
    expect(approvedScam.money).toBe(3650);
    expect(approvedScam.friendship).toBe(52);
  });

  it('applies 25% flash discount properly', () => {
    const result = resolveVendorAction({
      money: 5000,
      friendship: 60,
      price: 800,
      flaggedScam: false,
      action: 'discount',
    });
    expect(result.money).toBe(4400);
  });

  it('scores trips across the rebalanced v2 rating bands', () => {
    expect(
      calculateV2Score({
        money: 0,
        dayOneMoney: 6600,
        avgStamina: 20,
        fun: 30,
        friendship: 30,
      }).rating
    ).toBe('Trip Disaster');

    expect(
      calculateV2Score({
        money: 6600,
        dayOneMoney: 6600,
        avgStamina: 95,
        fun: 95,
        friendship: 95,
        objectivesDone: 8,
      }).rating
    ).toBe('Hall of Fame');
  });
});
