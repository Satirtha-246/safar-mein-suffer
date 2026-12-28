/**
 * Shared v2 constants usable in browser, server, and unit tests.
 */

export const ALL_ROLE_IDS = [
  'leader',
  'cashier',
  'foodie',
  'health-guard',
  'negotiator',
  'luggage-manager',
  'photographer',
  'explorer',
  'navigator',
];

export const CORE_ROLE_IDS = ['leader', 'cashier', 'foodie', 'health-guard'];

export const DIFFICULTY_PRESETS = {
  chill: {
    id: 'chill',
    label: 'Chill',
    budgetMultiplier: 1.35,
    planningCostRatio: 0.3,
    drainMultiplier: 0.75,
    rescueLimit: 2,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    budgetMultiplier: 1,
    planningCostRatio: 0.45,
    drainMultiplier: 1,
    rescueLimit: 1,
  },
  survival: {
    id: 'survival',
    label: 'Survival',
    budgetMultiplier: 0.72,
    planningCostRatio: 0.5,
    drainMultiplier: 1.35,
    rescueLimit: 1,
  },
};

export const MOVEMENT_CONFIG = {
  baseSpeed: 5.2,
  sprintSpeed: 7.4,
  exhaustedSpeed: 1.4,
  playerRadius: 0.55,
  interactRadius: 2.8,
  defaultHalfExtent: 40,
  staminaDrainPerSec: 1.2,
  sprintDrainPerSec: 8.5,
  restRecoveryPerSec: 12,
};

export const V2_RATING_BANDS = [
  { min: 115, label: 'Hall of Fame' },
  { min: 100, label: 'Legendary Trip' },
  { min: 80, label: 'Good Trip' },
  { min: 60, label: 'Survived, Barely' },
  { min: -Infinity, label: 'Trip Disaster' },
];
