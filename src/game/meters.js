export const BUDGET_MULTIPLIERS = {
  tight: 2 / 3,
  normal: 1,
  rich: 1.5,
};

export const STARTING_METERS = {
  energy: 100,
  fun: 50,
  friendship: 70,
};

export const METER_LIMITS = {
  money: { min: 0, max: Infinity },
  energy: { min: 0, max: 100 },
  fun: { min: 0, max: 100 },
  friendship: { min: 0, max: 100 },
};

/**
 * Clamp a numeric value inside [min, max].
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clampMeter(value, min, max) {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

/**
 * Calculate the starting budget from the card's Normal budget and mode.
 * @param {number} baseBudget
 * @param {'tight' | 'normal' | 'rich'} [budgetMode='normal']
 * @returns {number}
 */
export function getStartingBudget(baseBudget, budgetMode = 'normal') {
  const multiplier = BUDGET_MULTIPLIERS[budgetMode] ?? BUDGET_MULTIPLIERS.normal;
  return Math.max(0, Math.round(baseBudget * multiplier));
}

/**
 * Create the starting four meters for a trip.
 * @param {number} baseBudget
 * @param {'tight' | 'normal' | 'rich'} [budgetMode='normal']
 * @returns {{ money: number, energy: number, fun: number, friendship: number }}
 */
export function createInitialMeters(baseBudget, budgetMode = 'normal') {
  return {
    money: getStartingBudget(baseBudget, budgetMode),
    energy: STARTING_METERS.energy,
    fun: STARTING_METERS.fun,
    friendship: STARTING_METERS.friendship,
  };
}

/**
 * Return a new state object with meter effects applied and clamped to limits.
 * Does not mutate the input state.
 * @param {{ money: number, energy: number, fun: number, friendship: number }} state
 * @param {Partial<{ money: number, energy: number, fun: number, friendship: number }>} [effects]
 * @returns {{ money: number, energy: number, fun: number, friendship: number }}
 */
export function applyEffects(state, effects = {}) {
  const next = { ...state };
  for (const [key, limits] of Object.entries(METER_LIMITS)) {
    const delta = effects[key] ?? 0;
    next[key] = clampMeter((state[key] ?? 0) + delta, limits.min, limits.max);
  }
  return next;
}

/**
 * Return true if the team can afford the option without going below zero money.
 * @param {{ money: number }} meters
 * @param {{ effects?: { money?: number } }} option
 * @returns {boolean}
 */
export function canAffordOption(meters, option) {
  const moneyChange = option?.effects?.money ?? 0;
  return meters.money + moneyChange >= 0;
}

/**
 * Return true if money or energy has reached zero.
 * @param {{ money: number, energy: number }} meters
 * @returns {boolean}
 */
export function needsRescue(meters) {
  return meters.money <= 0 || meters.energy <= 0;
}
