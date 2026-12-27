import darjeelingChallenges from './content/darjeeling.json' with { type: 'json' };
import destinationsData from './content/destinations.json' with { type: 'json' };
import rolesData from './content/roles.json' with { type: 'json' };
import {
  createRoom,
  DEFAULT_SETTINGS,
  joinRoom,
  sendChatMessage,
  setReady,
  submitRolePick,
  submitVote,
  updateSettings,
  watchRoom,
} from './firebase/rooms.js';
import { getNextStep, pickNextChallenge } from './game/events.js';
import {
  applyEffects,
  createInitialMeters,
  getStartingBudget,
  needsRescue,
} from './game/meters.js';
import { ROLE_POWER_EFFECTS } from './game/powers.js';
import { createRng } from './game/rng.js';
import { assignRoles } from './game/roles.js';
import {
  findChallengeById,
  getRescueById,
  lockDiscussionAndReveal,
  maybeTakeOverHost,
  resolveCurrentEvent,
  resolveRescueChoice,
  startDiscussion,
  startJourney,
  triggerRolePower,
} from './host/engine.js';
import { appStore } from './state/store.js';
import { renderChatBox } from './ui/components/chatBox.js';
import { renderMetersBar } from './ui/components/metersBar.js';
import { renderChallengeScreen } from './ui/screens/challengeScreen.js';
import { renderDiscussionScreen, renderRoleRevealCard } from './ui/screens/discussionScreen.js';
import { renderHomeScreen } from './ui/screens/homeScreen.js';
import { renderLobbyScreen } from './ui/screens/lobbyScreen.js';
import { renderReportScreen } from './ui/screens/reportScreen.js';
import { renderStartScreen } from './ui/screens/startScreen.js';

const DARJEELING_BASE_BUDGET = 12000;
const TOTAL_SOLO_DAYS = 3;
const SOLO_PLAYER_ID = 'solo-player';

const roleById = Object.fromEntries(rolesData.map((role) => [role.id, role]));
const root = document.getElementById('app');

let mode = 'home';
let busy = false;
let draftName = '';
let draftCode = '';
let unsubscribeRoom = null;
let countdownTimer = null;
let hostLocking = false;

let soloSession = createSoloIdleSession('normal', 1);

/**
 * Create the initial idle state for the offline Darjeeling single-player mode.
 * @param {'tight' | 'normal' | 'rich'} budgetMode
 * @param {number} runCount
 */
function createSoloIdleSession(budgetMode, runCount) {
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
 * Start a solo 3-day Darjeeling trip.
 */
function startSoloRun() {
  const nextRun = soloSession.runCount;
  const assigned = assignRoles([SOLO_PLAYER_ID], 'auto', `darjeeling-${nextRun}`);
  const rng = createRng(`darjeeling-${nextRun}`);
  const firstChallenge = pickNextChallenge(darjeelingChallenges, {
    slot: 'morning',
    usedIds: [],
    rng,
  });

  soloSession = {
    screen: firstChallenge ? 'playing' : 'report',
    budgetMode: soloSession.budgetMode,
    runCount: nextRun,
    roleIds: assigned[SOLO_PLAYER_ID],
    startingBudget: getStartingBudget(DARJEELING_BASE_BUDGET, soloSession.budgetMode),
    meters: createInitialMeters(DARJEELING_BASE_BUDGET, soloSession.budgetMode),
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
 * Apply the selected option in solo mode.
 * @param {{ id: string, label: string, effects: Record<string, number> }} option
 */
function handleSoloSelectOption(option) {
  if (!soloSession.currentChallenge || soloSession.selectedOption) {
    return;
  }

  soloSession.meters = applyEffects(soloSession.meters, option.effects);
  soloSession.selectedOption = option;
  soloSession.history = [
    ...soloSession.history,
    {
      day: soloSession.day,
      slot: soloSession.slot,
      challengeText: soloSession.currentChallenge.text,
      choiceLabel: option.label,
    },
  ];
  renderApp();
}

/**
 * Advance solo mode to the next event or trip report.
 */
function handleSoloContinue() {
  if (needsRescue(soloSession.meters)) {
    soloSession.endedEarlyReason =
      soloSession.meters.money <= 0 ? 'Your trip budget ran out.' : 'Your team ran out of energy.';
    soloSession.screen = 'report';
    renderApp();
    return;
  }

  const next = getNextStep({
    day: soloSession.day,
    slot: soloSession.slot,
    totalDays: TOTAL_SOLO_DAYS,
  });
  if (next.done) {
    soloSession.screen = 'report';
    renderApp();
    return;
  }

  const nextChallenge = pickNextChallenge(darjeelingChallenges, {
    slot: next.slot,
    usedIds: soloSession.usedIds,
    rng: soloSession.rng,
  });

  if (!nextChallenge) {
    soloSession.screen = 'report';
    renderApp();
    return;
  }

  soloSession.day = next.day;
  soloSession.slot = next.slot;
  soloSession.currentChallenge = nextChallenge;
  soloSession.usedIds = [...soloSession.usedIds, nextChallenge.id];
  soloSession.selectedOption = null;
  renderApp();
}

/**
 * Stop listening to any active multiplayer room.
 */
function detachRoomListener() {
  if (unsubscribeRoom) {
    unsubscribeRoom();
    unsubscribeRoom = null;
  }
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

/**
 * Start a lightweight 1-second local countdown refresh for live timers.
 */
function ensureCountdownTimer() {
  if (countdownTimer) {
    return;
  }
  countdownTimer = setInterval(() => {
    const state = appStore.getState();
    const deadline = state.room?.state?.deadline;
    if (!deadline || mode !== 'multiplayer') {
      return;
    }

    const badge = document.querySelector('.timer-badge');
    if (badge) {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      const mins = Math.floor(remaining / 60);
      const secs = remaining % 60;
      badge.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
    }

    // Host automatically resolves when countdown expires.
    if (appStore.isHost() && !hostLocking && Date.now() >= deadline) {
      const phase = state.room?.state?.phase;
      if (phase === 'discussion') {
        hostLocking = true;
        lockDiscussionAndReveal(state.roomCode, state.room).finally(() => {
          hostLocking = false;
        });
      } else if (phase === 'journey') {
        hostLocking = true;
        resolveCurrentEvent(state.roomCode, state.room).finally(() => {
          hostLocking = false;
        });
      }
    }
  }, 1000);
}

/**
 * Subscribe to a room and handle host takeover + early ready transitions.
 * @param {string} code
 * @param {string} uid
 */
function enterRoom(code, uid) {
  detachRoomListener();
  mode = 'multiplayer';
  appStore.setState({ uid, roomCode: code, error: null });

  unsubscribeRoom = watchRoom(
    code,
    (room) => {
      if (!room) {
        detachRoomListener();
        appStore.clearRoom();
        mode = 'home';
        appStore.setState({ error: 'This room no longer exists.' });
        return;
      }

      appStore.setState({ room });
      ensureCountdownTimer();

      if (uid && room.meta?.hostId !== uid) {
        maybeTakeOverHost(code, room, uid).catch(() => {});
      }

      // Host ends discussion early when all connected players are Ready.
      if (uid && room.meta?.hostId === uid && !hostLocking) {
        const players = Object.values(room.players ?? {});
        const connected = players.filter((p) => p.connected !== false);
        if (
          room.state?.phase === 'discussion' &&
          connected.length > 0 &&
          connected.every((p) => Boolean(p.ready))
        ) {
          hostLocking = true;
          lockDiscussionAndReveal(code, room).finally(() => {
            hostLocking = false;
          });
        }
      }
    },
    (error) => {
      appStore.setState({ error: error.message });
    }
  );
}

/**
 * Leave the current room and return home.
 */
function leaveRoomToHome() {
  detachRoomListener();
  appStore.clearRoom();
  mode = 'home';
  renderApp();
}

/**
 * Create a multiplayer room and open the lobby.
 * @param {string} name
 */
async function handleCreateRoom(name) {
  draftName = name;
  busy = true;
  appStore.setState({ error: null });
  renderApp();
  try {
    const { code, uid } = await createRoom(name);
    enterRoom(code, uid);
  } catch (error) {
    appStore.setState({ error: error.message ?? 'Could not create room.' });
  } finally {
    busy = false;
    renderApp();
  }
}

/**
 * Join an existing multiplayer room by code.
 * @param {string} code
 * @param {string} name
 */
async function handleJoinRoom(code, name) {
  draftCode = code;
  draftName = name;
  busy = true;
  appStore.setState({ error: null });
  renderApp();
  try {
    const result = await joinRoom(code, name);
    enterRoom(result.code, result.uid);
  } catch (error) {
    appStore.setState({ error: error.message ?? 'Could not join room.' });
  } finally {
    busy = false;
    renderApp();
  }
}

/**
 * Convert Firebase chat map into a plain array for chatBox.
 * @param {Record<string, any> | undefined} chatMap
 */
function toChatArray(chatMap = {}) {
  return Object.entries(chatMap).map(([id, entry]) => ({
    id,
    uid: entry.uid,
    text: entry.text,
    sentAt: entry.sentAt,
  }));
}

/**
 * Render the multiplayer screens based on room.state.phase.
 * @param {HTMLElement} layout
 */
function renderMultiplayer(layout) {
  const { room, roomCode, uid } = appStore.getState();
  const isHost = appStore.isHost();

  if (!room || !roomCode || !uid) {
    const loading = document.createElement('section');
    loading.className = 'card';
    loading.textContent = 'Connecting to room...';
    layout.append(loading);
    return;
  }

  const state = room.state ?? {};
  const phase = state.phase ?? 'lobby';
  const players = room.players ?? {};
  const me = players[uid] ?? {};

  if (phase === 'lobby') {
    layout.append(
      renderLobbyScreen({
        roomCode,
        room,
        currentUid: uid,
        isHost,
        onUpdateSettings: (patch) => updateSettings(roomCode, patch),
        onQuickStart: async () => {
          await updateSettings(roomCode, DEFAULT_SETTINGS);
          await startDiscussion(roomCode, { ...room, settings: DEFAULT_SETTINGS });
        },
        onStartDiscussion: () => startDiscussion(roomCode, room),
        onLeave: leaveRoomToHome,
      })
    );
    return;
  }

  if (phase === 'discussion') {
    layout.append(
      renderDiscussionScreen({
        room,
        currentUid: uid,
        isHost,
        destinations: destinationsData,
        roles: rolesData,
        onVoteDestination: (destId) => submitVote(roomCode, 'destination', destId),
        onPickRole: (roleId) => submitRolePick(roomCode, roleId),
        onToggleReady: (ready) => setReady(roomCode, ready),
        onSendChat: (text) => sendChatMessage(roomCode, text),
        onLockAndReveal: () => lockDiscussionAndReveal(roomCode, room),
      })
    );
    return;
  }

  if (phase === 'reveal') {
    const destCard = destinationsData.find((d) => d.id === state.destination);
    layout.append(
      renderRoleRevealCard({
        destinationName: destCard?.name ?? state.destination ?? 'Trip',
        startingBudget: state.startingBudget ?? 12000,
        players,
        roles: rolesData,
        isHost,
        onContinue: () => startJourney(roomCode, room),
      })
    );
    return;
  }

  const meters = {
    money: state.money ?? 0,
    energy: state.energy ?? 0,
    fun: state.fun ?? 0,
    friendship: state.friendship ?? 0,
  };
  const startingBudget = state.startingBudget ?? DARJEELING_BASE_BUDGET;

  if (phase === 'rescue') {
    const rescue = getRescueById(state.rescueId);
    const card = document.createElement('section');
    card.className = 'card challenge-card';

    const badge = document.createElement('span');
    badge.className = 'badge badge-mini';
    badge.textContent = 'Rescue challenge';

    const text = document.createElement('h2');
    text.className = 'challenge-text';
    text.textContent = rescue?.text ?? 'Emergency! Choose how to recover.';

    const list = document.createElement('div');
    list.className = 'options-list';

    for (const option of rescue?.options ?? []) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.disabled = !isHost;
      btn.textContent = option.label;
      if (isHost) {
        btn.addEventListener('click', () => resolveRescueChoice(roomCode, room, option));
      }
      list.append(btn);
    }

    card.append(badge, text, list);
    layout.append(renderMetersBar(meters, startingBudget), card);
    return;
  }

  if (phase === 'journey') {
    const challenge = findChallengeById(state.destination ?? 'darjeeling', state.challengeId);
    if (!challenge) {
      layout.append(renderMetersBar(meters, startingBudget));
      return;
    }

    const roundId = state.roundId ?? `d${state.day}-${state.slot}`;
    const votes = room.votes?.[roundId] ?? {};
    const myVote = votes[uid] ?? null;
    const votedCount = Object.keys(votes).length;
    const roleName = roleById[challenge.role]?.name ?? challenge.role;

    const topBar = document.createElement('div');
    topBar.className = 'card discussion-top-row';
    const voteStatus = document.createElement('span');
    voteStatus.className = 'badge badge-slot';
    voteStatus.textContent = `Votes: ${votedCount}/${Object.keys(players).length}${myVote ? ' (you voted)' : ''}`;

    const timerBadge = document.createElement('span');
    timerBadge.className = 'timer-badge';
    const remaining = state.deadline
      ? Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000))
      : 0;
    timerBadge.textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
    topBar.append(voteStatus, timerBadge);

    layout.append(
      renderMetersBar(meters, startingBudget),
      topBar,
      renderChallengeScreen({
        day: state.day ?? 1,
        totalDays: room.settings?.days ?? 3,
        slot: state.slot ?? 'morning',
        challenge,
        roleName,
        meters,
        selectedOption: null,
        onSelectOption: (option) => submitVote(roomCode, roundId, option.id),
        onContinue: () => resolveCurrentEvent(roomCode, room),
        isFinalStep: false,
      })
    );

    // Role powers (once per day)
    const myRoleIds = Object.keys(me.roles ?? {});
    if (myRoleIds.length > 0 && isHost) {
      const powerBar = document.createElement('section');
      powerBar.className = 'card';
      const powerHeading = document.createElement('span');
      powerHeading.className = 'section-label';
      powerHeading.textContent = 'Daily role powers';
      const powerRow = document.createElement('div');
      powerRow.className = 'role-chips';

      for (const roleId of myRoleIds) {
        const meta = ROLE_POWER_EFFECTS[roleId];
        if (!meta) {
          continue;
        }
        const usedToday = state.powersUsed?.[roleId] === state.day;
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.className = 'btn btn-secondary';
        pBtn.disabled = usedToday;
        pBtn.textContent = usedToday ? `${meta.label} (used)` : meta.label;
        pBtn.addEventListener('click', () => triggerRolePower(roomCode, room, roleId));
        powerRow.append(pBtn);
      }

      powerBar.append(powerHeading, powerRow);
      layout.append(powerBar);
    }

    if (isHost) {
      const resolveBtn = document.createElement('button');
      resolveBtn.type = 'button';
      resolveBtn.className = 'btn btn-primary';
      resolveBtn.textContent = 'Lock votes & continue';
      resolveBtn.addEventListener('click', () => resolveCurrentEvent(roomCode, room));
      layout.append(resolveBtn);
    }

    const chatCard = document.createElement('section');
    chatCard.className = 'card';
    chatCard.append(
      renderChatBox({
        messages: toChatArray(room.chat),
        players,
        currentUid: uid,
        onSend: (text) => sendChatMessage(roomCode, text),
      })
    );
    layout.append(chatCard);
    return;
  }

  // Report phase
  layout.append(
    renderReportScreen({
      meters,
      startingBudget,
      history: state.history ?? [],
      endedEarlyReason: state.endedEarlyReason ?? null,
      onPlayAgain: leaveRoomToHome,
    })
  );
}

/**
 * Render the active screen into #app without innerHTML.
 */
function renderApp() {
  if (!root) {
    return;
  }

  const layout = document.createElement('main');
  layout.className = 'game-layout';

  if (mode === 'home') {
    layout.append(
      renderHomeScreen({
        playerName: draftName,
        joinCode: draftCode,
        error: appStore.getState().error,
        busy,
        onCreateRoom: handleCreateRoom,
        onJoinRoom: handleJoinRoom,
        onPlaySolo: () => {
          mode = 'solo';
          renderApp();
        },
      })
    );
  } else if (mode === 'multiplayer') {
    renderMultiplayer(layout);
  } else if (soloSession.screen === 'start') {
    const roleNames = soloSession.roleIds.map((id) => roleById[id]?.name ?? id);
    layout.append(
      renderStartScreen({
        baseBudget: DARJEELING_BASE_BUDGET,
        budgetMode: soloSession.budgetMode,
        roleNames,
        onBudgetChange: (budgetMode) => {
          soloSession.budgetMode = budgetMode;
          renderApp();
        },
        onStart: startSoloRun,
      })
    );
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'btn btn-ghost';
    backBtn.textContent = 'Back to Home';
    backBtn.addEventListener('click', () => {
      mode = 'home';
      renderApp();
    });
    layout.append(backBtn);
  } else if (soloSession.screen === 'playing' && soloSession.currentChallenge) {
    const activeRole =
      roleById[soloSession.currentChallenge.role]?.name ?? soloSession.currentChallenge.role;
    const isFinalStep =
      needsRescue(soloSession.meters) ||
      getNextStep({
        day: soloSession.day,
        slot: soloSession.slot,
        totalDays: TOTAL_SOLO_DAYS,
      }).done;

    layout.append(
      renderMetersBar(soloSession.meters, soloSession.startingBudget),
      renderChallengeScreen({
        day: soloSession.day,
        totalDays: TOTAL_SOLO_DAYS,
        slot: soloSession.slot,
        challenge: soloSession.currentChallenge,
        roleName: activeRole,
        meters: soloSession.meters,
        selectedOption: soloSession.selectedOption,
        onSelectOption: handleSoloSelectOption,
        onContinue: handleSoloContinue,
        isFinalStep,
      })
    );
  } else {
    layout.append(
      renderReportScreen({
        meters: soloSession.meters,
        startingBudget: soloSession.startingBudget,
        history: soloSession.history,
        endedEarlyReason: soloSession.endedEarlyReason,
        onPlayAgain: () => {
          soloSession = createSoloIdleSession(soloSession.budgetMode, soloSession.runCount + 1);
          renderApp();
        },
      })
    );
  }

  root.replaceChildren(layout);
}

appStore.subscribe(() => {
  if (mode === 'multiplayer' || mode === 'home') {
    renderApp();
  }
});

renderApp();
