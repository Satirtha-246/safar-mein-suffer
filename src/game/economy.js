import { DIFFICULTY_PRESETS, V2_RATING_BANDS } from './constants.js';
import { clampMeter } from './meters.js';

/**
 * Compute starting trip budget and upfront planning cost for a difficulty mode.
 * Fixes v1's overly easy economy by reserving planning cost before Day 1.
 * @param {number} baseBudget
 * @param {'chill' | 'normal' | 'survival'} [difficulty='normal']
 * @returns {{ grossBudget: number, planningCost: number, dayOneMoney: number }}
 */
export function calculateStartingEconomy(baseBudget, difficulty = 'normal') {
  const preset = DIFFICULTY_PRESETS[difficulty] ?? DIFFICULTY_PRESETS.normal;
  const grossBudget = Math.round(baseBudget * preset.budgetMultiplier);
  const planningCost = Math.round((grossBudget * preset.planningCostRatio) / 100) * 100;
  const dayOneMoney = Math.max(0, grossBudget - planningCost);
  return { grossBudget, planningCost, dayOneMoney };
}

/**
 * Apply a Cashier vendor decision (inspect/approve/veto) with scam protection.
 * @param {{
 *   money: number,
 *   friendship: number,
 *   price: number,
 *   flaggedScam: boolean,
 *   action: 'approve' | 'veto' | 'discount'
 * }} input
 * @returns {{
 *   money: number,
 *   friendship: number,
 *   saved: number,
 *   message: string
 * }}
 */
export function resolveVendorAction({ money, friendship, price, flaggedScam, action }) {
  const safePrice = Math.max(0, Math.round(price));

  if (action === 'veto') {
    return {
      money,
      friendship: clampMeter(friendship + (flaggedScam ? 8 : -4), 0, 100),
      saved: flaggedScam ? safePrice : 0,
      message: flaggedScam
        ? `Caught an overcharge! Saved ₹${safePrice}.`
        : 'Vetoed a fair stall — team grumbles slightly.',
    };
  }

  const finalPrice = action === 'discount' ? Math.round(safePrice * 0.75) : safePrice;
  const scamPenalty = flaggedScam && action === 'approve' ? Math.round(safePrice * 0.35) : 0;
  const totalCost = finalPrice + scamPenalty;

  return {
    money: Math.max(0, money - totalCost),
    friendship: clampMeter(friendship + (scamPenalty > 0 ? -8 : 3), 0, 100),
    saved: safePrice - totalCost,
    message:
      scamPenalty > 0
        ? `Overcharged! Paid ₹${totalCost} (included ₹${scamPenalty} scam fee).`
        : action === 'discount'
          ? `Flash discount! Paid ₹${totalCost}.`
          : `Paid ₹${totalCost}.`,
  };
}

/**
 * Calculate the rebalanced v2 trip score and rating label.
 * @param {{
 *   money: number,
 *   dayOneMoney: number,
 *   avgStamina: number,
 *   fun: number,
 *   friendship: number,
 *   objectivesDone?: number,
 *   secretMissionBonus?: number
 * }} input
 * @returns {{ score: number, rating: string }}
 */
export function calculateV2Score({
  money,
  dayOneMoney,
  avgStamina,
  fun,
  friendship,
  objectivesDone = 0,
  secretMissionBonus = 0,
}) {
  const moneyPct = dayOneMoney > 0 ? clampMeter((money / dayOneMoney) * 100, 0, 100) : 0;
  const stamina = clampMeter(avgStamina, 0, 100);
  const safeFun = clampMeter(fun, 0, 100);
  const safeFriend = clampMeter(friendship, 0, 100);

  const weighted = moneyPct * 0.35 + stamina * 0.25 + safeFun * 0.2 + safeFriend * 0.2;
  const score = Math.round(weighted + objectivesDone * 3 + secretMissionBonus);
  const rating = V2_RATING_BANDS.find((band) => score >= band.min)?.label ?? 'Trip Disaster';

  return { score, rating };
}
