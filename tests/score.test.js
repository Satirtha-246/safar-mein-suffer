import { describe, expect, it } from 'vitest';
import { calculateScore, getRating } from '../src/game/score.js';

describe('score', () => {
  it('maps score boundaries to the GDD ratings', () => {
    expect(getRating(0)).toBe('Survived, barely');
    expect(getRating(79)).toBe('Survived, barely');
    expect(getRating(80)).toBe('Good trip');
    expect(getRating(119)).toBe('Good trip');
    expect(getRating(120)).toBe('Legendary trip');
  });

  it('calculates score using starting budget percentage and challenge bonus', () => {
    const result = calculateScore({
      meters: { money: 6000, energy: 80, fun: 70, friendship: 90 },
      startingBudget: 12000,
      challengesCompleted: 9,
    });

    // money% = 50, average = (50 + 80 + 70 + 90) / 4 = 72.5, bonus = 45, total = 117.5 -> 118
    expect(result).toEqual({
      moneyPercent: 50,
      averageMeters: 73,
      challengeBonus: 45,
      score: 118,
      rating: 'Good trip',
    });
  });

  it('handles zero budget, zero money, and legendary scores safely', () => {
    const zeroBudget = calculateScore({
      meters: { money: 1000, energy: 40, fun: 40, friendship: 40 },
      startingBudget: 0,
      challengesCompleted: 0,
    });
    expect(zeroBudget.moneyPercent).toBe(0);
    expect(zeroBudget.score).toBe(30);
    expect(zeroBudget.rating).toBe('Survived, barely');

    const legendary = calculateScore({
      meters: { money: 18000, energy: 90, fun: 85, friendship: 90 },
      startingBudget: 18000,
      challengesCompleted: 9,
    });
    expect(legendary.score).toBe(136);
    expect(legendary.rating).toBe('Legendary trip');
  });

  it('clamps money percentage at 100 when ending money exceeds starting budget', () => {
    const result = calculateScore({
      meters: { money: 15000, energy: 50, fun: 50, friendship: 50 },
      startingBudget: 12000,
      challengesCompleted: 0,
    });

    expect(result.moneyPercent).toBe(100);
    expect(result.score).toBe(63);
  });
});
