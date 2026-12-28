import darjeelingChallenges from '../content/darjeeling.json' with { type: 'json' };
import minigamesData from '../content/minigames.json' with { type: 'json' };
import rolesData from '../content/roles.json' with { type: 'json' };
import { getNextStep, pickNextChallenge } from '../game/events.js';
import {
  applyEffects,
  createInitialMeters,
  getStartingBudget,
  needsRescue,
} from '../game/meters.js';
import { createRng } from '../game/rng.js';
import { assignRoles } from '../game/roles.js';
import { renderBargainGame } from '../minigames/bargain.js';
import { renderPackingGame } from '../minigames/packing.js';
import { renderQuizGame } from '../minigames/quiz.js';
import { playSfx } from '../ui/audio.js';
import { renderMetersBar } from '../ui/components/metersBar.js';
import { renderChallengeScreen } from '../ui/screens/challengeScreen.js';
import { renderReportScreen } from '../ui/screens/reportScreen.js';
import { renderStartScreen } from '../ui/screens/startScreen.js';

const DARJEELING_BASE_BUDGET = 12000;
const TOTAL_SOLO_DAYS = 3;
const SOLO_PLAYER_ID = 'solo-player';

const roleById = Object.fromEntries(rolesData.map((role) => [role.id, role]));

function buildMinigameCard(type, destinationId, maxBudget, onComplete) {
  const destKey = destinationId === 'goa' ? 'goa' : 'darjeeling';
  const destName = destKey === 'goa' ? 'Goa' : 'Darjeeling';

  if (type === 'packing') {
    return renderPackingGame({ config: minigamesData.packing[destKey], onComplete });
  }
  if (type === 'bargain') {
    return renderBargainGame({ config: minigamesData.bargain[destKey], maxBudget, onComplete });
  }
  if (type === 'quiz') {
    return renderQuizGame({
      questions: minigamesData.quiz[destKey],
      destinationName: destName,
      onComplete,
    });
  }
  return null;
}

/**
 * Create the self-contained single-player Darjeeling controller.
 * @param {{ onChange: () => void, onBackHome: () => void }} hooks
 */
export function createSoloController({ onChange, onBackHome }) {
  let session = createIdle('normal', 1);

  function createIdle(budgetMode, runCount) {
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

  function startRun() {
    playSfx('tap');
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
    onChange();
  }

  function selectOption(option) {
    if (!session.currentChallenge || session.selectedOption) {
      return;
    }
    const funDelta = option.effects?.fun ?? 0;
    playSfx(funDelta >= 0 ? 'success' : 'warn');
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
    onChange();
  }

  function continueRun() {
    if (needsRescue(session.meters)) {
      playSfx('warn');
      session.endedEarlyReason =
        session.meters.money <= 0 ? 'Your trip budget ran out.' : 'Your team ran out of energy.';
      session.screen = 'report';
      onChange();
      return;
    }

    const next = getNextStep({ day: session.day, slot: session.slot, totalDays: TOTAL_SOLO_DAYS });
    if (next.done) {
      playSfx('finish');
      session.screen = 'report';
      onChange();
      return;
    }

    const nextChallenge = pickNextChallenge(darjeelingChallenges, {
      slot: next.slot,
      usedIds: session.usedIds,
      rng: session.rng,
    });

    if (!nextChallenge) {
      playSfx('finish');
      session.screen = 'report';
      onChange();
      return;
    }

    playSfx('tap');
    session.day = next.day;
    session.slot = next.slot;
    session.currentChallenge = nextChallenge;
    session.usedIds = [...session.usedIds, nextChallenge.id];
    session.selectedOption = null;
    onChange();
  }

  /**
   * Render the active solo screen nodes for #overlay-layer.
   * @returns {HTMLElement[]}
   */
  function renderNodes() {
    if (session.screen === 'start') {
      const roleNames = session.roleIds.map((id) => roleById[id]?.name ?? id);
      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'btn btn-ghost';
      backBtn.textContent = 'Back to Home';
      backBtn.addEventListener('click', () => {
        playSfx('tap');
        onBackHome();
      });

      return [
        renderStartScreen({
          baseBudget: DARJEELING_BASE_BUDGET,
          budgetMode: session.budgetMode,
          roleNames,
          onBudgetChange: (budgetMode) => {
            playSfx('tap');
            session.budgetMode = budgetMode;
            onChange();
          },
          onStart: startRun,
        }),
        backBtn,
      ];
    }

    if (session.screen === 'playing' && session.currentChallenge) {
      const challenge = session.currentChallenge;
      const activeRole = roleById[challenge.role]?.name ?? challenge.role;
      const isFinalStep =
        needsRescue(session.meters) ||
        getNextStep({ day: session.day, slot: session.slot, totalDays: TOTAL_SOLO_DAYS }).done;

      const miniCard =
        !session.selectedOption && challenge.placeholderMinigame
          ? buildMinigameCard(
              challenge.placeholderMinigame,
              'darjeeling',
              session.meters.money,
              selectOption
            )
          : null;

      return [
        renderMetersBar(session.meters, session.startingBudget),
        miniCard ??
          renderChallengeScreen({
            day: session.day,
            totalDays: TOTAL_SOLO_DAYS,
            slot: session.slot,
            challenge,
            roleName: activeRole,
            meters: session.meters,
            selectedOption: session.selectedOption,
            onSelectOption: selectOption,
            onContinue: continueRun,
            isFinalStep,
          }),
      ];
    }

    return [
      renderReportScreen({
        meters: session.meters,
        startingBudget: session.startingBudget,
        history: session.history,
        endedEarlyReason: session.endedEarlyReason,
        onPlayAgain: () => {
          playSfx('tap');
          session = createIdle(session.budgetMode, session.runCount + 1);
          onChange();
        },
      }),
    ];
  }

  return { renderNodes };
}
