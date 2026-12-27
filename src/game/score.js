import { clampMeter } from './meters.js';

export const POINTS_PER_CHALLENGE = 5;

/**
 * Return the trip rating label from the GDD score bands.
 * @param {number} score
 * @returns {'Survived, barely' | 'Good trip' | 'Legendary trip'}
 */
export function getRating(score) {
  if (score >= 120) {
    return 'Legendary trip';
  }
  if (score >= 80) {
    return 'Good trip';
  }
  return 'Survived, barely';
}

/**
 * Calculate the final trip score, breakdown, and rating.
 * Score = average of (money% of starting budget, energy, fun, friendship) + 5 per completed challenge.
 * @param {{
 *   meters: { money: number, energy: number, fun: number, friendship: number },
 *   startingBudget: number,
 *   challengesCompleted?: number
 * }} input
 * @returns {{
 *   moneyPercent: number,
 *   averageMeters: number,
 *   challengeBonus: number,
 *   score: number,
 *   rating: 'Survived, barely' | 'Good trip' | 'Legendary trip'
 * }}
 */
export function calculateScore({ meters, startingBudget, challengesCompleted = 0 }) {
  const moneyPercent =
    startingBudget > 0 ? clampMeter((meters.money / startingBudget) * 100, 0, 100) : 0;

  const energy = clampMeter(meters.energy, 0, 100);
  const fun = clampMeter(meters.fun, 0, 100);
  const friendship = clampMeter(meters.friendship, 0, 100);

  const averageMeters = (moneyPercent + energy + fun + friendship) / 4;
  const challengeBonus = Math.max(0, challengesCompleted) * POINTS_PER_CHALLENGE;
  const score = Math.round(averageMeters + challengeBonus);

  return {
    moneyPercent: Math.round(moneyPercent),
    averageMeters: Math.round(averageMeters),
    challengeBonus,
    score,
    rating: getRating(score),
  };
}
