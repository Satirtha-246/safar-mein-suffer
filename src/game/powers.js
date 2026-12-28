import { applyEffects } from './meters.js';

export const ROLE_POWER_EFFECTS = {
  leader: {
    label: 'Rally team plan',
    effects: { fun: 5, friendship: 5 },
  },
  cashier: {
    label: 'Negotiate discount',
    effects: { money: 300 },
  },
  foodie: {
    label: 'Find cheap eatery',
    effects: { energy: 10, fun: 5 },
  },
  'health-guard': {
    label: 'First aid boost',
    effects: { energy: 15 },
  },
};

/**
 * Apply a once-per-day role power if it has not been used on the current day.
 * Returns null if the role is unknown or already used today.
 * @param {{
 *   meters: { money: number, energy: number, fun: number, friendship: number },
 *   powersUsed?: Record<string, number>,
 *   roleId: string,
 *   day: number
 * }} input
 * @returns {{
 *   meters: { money: number, energy: number, fun: number, friendship: number },
 *   powersUsed: Record<string, number>,
 *   label: string
 * } | null}
 */
export function applyRolePower({ meters, powersUsed = {}, roleId, day }) {
  const power = ROLE_POWER_EFFECTS[roleId];
  if (!power) {
    return null;
  }
  if (powersUsed[roleId] === day) {
    return null;
  }

  return {
    meters: applyEffects(meters, power.effects),
    powersUsed: {
      ...powersUsed,
      [roleId]: day,
    },
    label: power.label,
  };
}
