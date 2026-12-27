import rolesData from './content/roles.json' with { type: 'json' };
import darjeelingChallenges from './content/darjeeling.json' with { type: 'json' };
import { getNextStep, pickNextChallenge } from './game/events.js';
import {
  applyEffects,
  createInitialMeters,
  getStartingBudget,
  needsRescue,
} from './game/meters.js';
import { createRng } from './game/rng.js';
import { assignRoles } from './game/roles.js';
import { renderMetersBar } from './ui/components/metersBar.js';
import { renderChallengeScreen } from './ui/screens/challengeScreen.js';
import { renderReportScreen } from './ui/screens/reportScreen.js';
import { renderStartScreen } from './ui/screens/startScreen.js';

const DARJEELING_BASE_BUDGET = 12000;
const TOTAL_DAYS = 3;
const SOLO_PLAYER_ID = 'solo-player';

const roleById = Object.fromEntries(rolesData.map((role) => [role.id, role]));
const root = document.getElementById('app');

let session = createIdleSession('normal', 1);

/**
 * Create the initial idle state before starting a run.
 * @param {'tight' | 'normal' | 'rich'} budgetMode
 * @param {number} runCount
 */
function createIdleSession(budgetMode, runCount) {
  const assigned = assignRoles([SOLO_PLAYER_ID], 'auto', `darjeeling-${runCount}`);
  return {
    screen: 'start',
    budgetMode,
    runCount,
    roleIds: assigned[SOLO_PLAYER_ID],
    startingBudget: getStartingBudget(DARJEELING_BASE_BUDGET, budgetMode),
    meters: createInitialMeters(DARJEELING_BASE_BUDGET, budgetMode),
    day: 1,
    slot: 'morning',
    rng: createRng(`darjeeling-${runCount}`),
    usedIds: [],
    currentChallenge: null,
    selectedOption: null,
    history: [],
    endedEarlyReason: null,
  };
}

/**
 * Start a new 3-day Darjeeling run with the chosen budget mode.
 */
function startRun() {
  const nextRun = session.runCount;
  const assigned = assignRoles([SOLO_PLAYER_ID], 'auto', `darjeeling-${nextRun}`);
  const rng = createRng(`darjeeling-${nextRun}`);
  const firstChallenge = pickNextChallenge(darjeelingChallenges, {
    slot: 'morning',
    usedIds: [],
    rng,
  });

  session = {
    screen: firstChallenge ? 'playing' : 'report',
    budgetMode: session.budgetMode,
    runCount: nextRun,
    roleIds: assigned[SOLO_PLAYER_ID],
    startingBudget: getStartingBudget(DARJEELING_BASE_BUDGET, session.budgetMode),
    meters: createInitialMeters(DARJEELING_BASE_BUDGET, session.budgetMode),
    day: 1,
    slot: 'morning',
    rng,
    usedIds: firstChallenge ? [firstChallenge.id] : [],
    currentChallenge: firstChallenge,
    selectedOption: null,
    history: [],
    endedEarlyReason: firstChallenge ? null : 'No challenge cards found for Day 1 morning.',
  };
  renderApp();
}

/**
 * Apply the selected option's effects and show its outcome before advancing.
 * @param {{ id: string, label: string, effects: Record<string, number> }} option
 */
function handleSelectOption(option) {
  if (!session.currentChallenge || session.selectedOption) {
    return;
  }

  session.meters = applyEffects(session.meters, option.effects);
  session.selectedOption = option;
  session.history = [
    ...session.history,
    {
      day: session.day,
      slot: session.slot,
      challengeText: session.currentChallenge.text,
      choiceLabel: option.label,
    },
  ];
  renderApp();
}

/**
 * Advance to the next slot/day, or finish the trip early/normally.
 */
function handleContinue() {
  if (needsRescue(session.meters)) {
    session.endedEarlyReason =
      session.meters.money <= 0
        ? 'Your trip budget ran out. (Rescue challenge arrives in Phase 3.)'
        : 'Your team ran out of energy. (Rescue challenge arrives in Phase 3.)';
    session.screen = 'report';
    renderApp();
    return;
  }

  const next = getNextStep({ day: session.day, slot: session.slot, totalDays: TOTAL_DAYS });
  if (next.done) {
    session.screen = 'report';
    renderApp();
    return;
  }

  const nextChallenge = pickNextChallenge(darjeelingChallenges, {
    slot: next.slot,
    usedIds: session.usedIds,
    rng: session.rng,
  });

  if (!nextChallenge) {
    session.screen = 'report';
    renderApp();
    return;
  }

  session.day = next.day;
  session.slot = next.slot;
  session.currentChallenge = nextChallenge;
  session.usedIds = [...session.usedIds, nextChallenge.id];
  session.selectedOption = null;
  renderApp();
}

/**
 * Return to the start screen with a fresh seed.
 */
function handlePlayAgain() {
  session = createIdleSession(session.budgetMode, session.runCount + 1);
  renderApp();
}

/**
 * Render the active screen into the #app container without innerHTML.
 */
function renderApp() {
  if (!root) {
    return;
  }

  const layout = document.createElement('main');
  layout.className = 'game-layout';

  if (session.screen === 'start') {
    const roleNames = session.roleIds.map((id) => roleById[id]?.name ?? id);
    layout.append(
      renderStartScreen({
        baseBudget: DARJEELING_BASE_BUDGET,
        budgetMode: session.budgetMode,
        roleNames,
        onBudgetChange: (mode) => {
          session.budgetMode = mode;
          renderApp();
        },
        onStart: startRun,
      })
    );
  } else if (session.screen === 'playing' && session.currentChallenge) {
    const activeRole =
      roleById[session.currentChallenge.role]?.name ?? session.currentChallenge.role;
    const isFinalStep =
      needsRescue(session.meters) ||
      getNextStep({ day: session.day, slot: session.slot, totalDays: TOTAL_DAYS }).done;

    layout.append(
      renderMetersBar(session.meters, session.startingBudget),
      renderChallengeScreen({
        day: session.day,
        totalDays: TOTAL_DAYS,
        slot: session.slot,
        challenge: session.currentChallenge,
        roleName: activeRole,
        meters: session.meters,
        selectedOption: session.selectedOption,
        onSelectOption: handleSelectOption,
        onContinue: handleContinue,
        isFinalStep,
      })
    );
  } else {
    layout.append(
      renderReportScreen({
        meters: session.meters,
        startingBudget: session.startingBudget,
        history: session.history,
        endedEarlyReason: session.endedEarlyReason,
        onPlayAgain: handlePlayAgain,
      })
    );
  }

  root.replaceChildren(layout);
}

renderApp();
