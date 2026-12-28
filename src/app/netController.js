import destinationsData from '../content/destinations.json' with { type: 'json' };
import rolesData from '../content/roles.json' with { type: 'json' };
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
  watchServerTimeOffset,
} from '../firebase/rooms.js';
import { ROLE_POWER_EFFECTS } from '../game/powers.js';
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
} from '../host/engine.js';
import { appStore } from '../state/store.js';
import { playSfx } from '../ui/audio.js';
import { renderChatBox } from '../ui/components/chatBox.js';
import { renderMetersBar } from '../ui/components/metersBar.js';
import { renderChallengeScreen } from '../ui/screens/challengeScreen.js';
import { renderDiscussionScreen, renderRoleRevealCard } from '../ui/screens/discussionScreen.js';
import { renderLobbyScreen } from '../ui/screens/lobbyScreen.js';
import { renderReportScreen } from '../ui/screens/reportScreen.js';

const DEFAULT_BASE_BUDGET = 12000;
const roleById = Object.fromEntries(rolesData.map((role) => [role.id, role]));

function toChatArray(chatMap = {}) {
  return Object.entries(chatMap).map(([id, entry]) => ({
    id,
    uid: entry.uid,
    text: entry.text,
    sentAt: entry.sentAt,
  }));
}

/**
 * Create the multiplayer room controller using Firebase server clock offset
 * so countdown timers stay synchronized across all phones.
 * @param {{
 *   onEnterRoom: () => void,
 *   onLeaveRoom: () => void,
 *   onChange: () => void
 * }} hooks
 */
export function createNetController({ onEnterRoom, onLeaveRoom, onEnterShared3D, onChange }) {
  let busy = false;
  let draftName = '';
  let draftCode = '';
  let draftChat = '';
  let serverOffsetMs = 0;
  let unsubscribeRoom = null;
  let unsubscribeOffset = null;
  let countdownTimer = null;
  let hostLocking = false;

  function serverNow() {
    return Date.now() + serverOffsetMs;
  }

  function detachListeners() {
    if (unsubscribeRoom) {
      unsubscribeRoom();
      unsubscribeRoom = null;
    }
    if (unsubscribeOffset) {
      unsubscribeOffset();
      unsubscribeOffset = null;
    }
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function ensureTimer() {
    if (countdownTimer) {
      return;
    }
    countdownTimer = setInterval(() => {
      const state = appStore.getState();
      const deadline = state.room?.state?.deadline;
      if (!deadline) {
        return;
      }

      const now = serverNow();
      const badge = document.querySelector('.timer-badge');
      if (badge) {
        const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
        const mins = Math.floor(remaining / 60);
        const secs = remaining % 60;
        badge.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
      }

      if (appStore.isHost() && !hostLocking && now >= deadline) {
        const phase = state.room?.state?.phase;
        if (phase === 'discussion') {
          hostLocking = true;
          lockDiscussionAndReveal(state.roomCode, state.room).finally(() => {
            hostLocking = false;
          });
        } else if (phase === 'journey') {
          hostLocking = true;
          resolveCurrentEvent(state.roomCode, state.room, serverNow()).finally(() => {
            hostLocking = false;
          });
        }
      }
    }, 1000);
  }

  function enterRoom(code, uid) {
    detachListeners();
    appStore.setState({ uid, roomCode: code, error: null });
    onEnterRoom();

    unsubscribeOffset = watchServerTimeOffset((offset) => {
      serverOffsetMs = offset;
    });

    unsubscribeRoom = watchRoom(
      code,
      (room) => {
        if (!room) {
          detachListeners();
          appStore.clearRoom();
          appStore.setState({ error: 'This room no longer exists.' });
          onLeaveRoom();
          return;
        }

        appStore.setState({ room });
        ensureTimer();

        if (uid && room.meta?.hostId !== uid) {
          maybeTakeOverHost(code, room, uid).catch(() => {});
        }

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

  async function handleCreateRoom(name) {
    draftName = name;
    busy = true;
    appStore.setState({ error: null });
    onChange();
    try {
      const { code, uid } = await createRoom(name);
      playSfx('success');
      enterRoom(code, uid);
    } catch (error) {
      playSfx('warn');
      appStore.setState({ error: error.message ?? 'Could not create room.' });
    } finally {
      busy = false;
      onChange();
    }
  }

  async function handleJoinRoom(code, name) {
    draftCode = code;
    draftName = name;
    busy = true;
    appStore.setState({ error: null });
    onChange();
    try {
      const result = await joinRoom(code, name);
      playSfx('success');
      enterRoom(result.code, result.uid);
    } catch (error) {
      playSfx('warn');
      appStore.setState({ error: error.message ?? 'Could not join room.' });
    } finally {
      busy = false;
      onChange();
    }
  }

  function leaveRoom() {
    playSfx('tap');
    detachListeners();
    draftChat = '';
    appStore.clearRoom();
    onLeaveRoom();
  }

  function getHomeProps() {
    return {
      playerName: draftName,
      joinCode: draftCode,
      error: appStore.getState().error,
      busy,
      onCreateRoom: handleCreateRoom,
      onJoinRoom: handleJoinRoom,
    };
  }

  /**
   * Render the active multiplayer screen nodes for #overlay-layer.
   * @returns {HTMLElement[]}
   */
  function renderNodes() {
    const { room, roomCode, uid } = appStore.getState();
    const isHost = appStore.isHost();

    if (!room || !roomCode || !uid) {
      const loading = document.createElement('section');
      loading.className = 'card';
      loading.textContent = 'Connecting to room...';
      return [loading];
    }

    const state = room.state ?? {};
    const phase = state.phase ?? 'lobby';
    const players = room.players ?? {};
    const me = players[uid] ?? {};

    if (phase === 'lobby') {
      const lobbyNode = renderLobbyScreen({
        roomCode,
        room,
        currentUid: uid,
        isHost,
        onUpdateSettings: (patch) => updateSettings(roomCode, patch),
        onQuickStart: async () => {
          playSfx('tap');
          await updateSettings(roomCode, DEFAULT_SETTINGS);
          await startDiscussion(roomCode, { ...room, settings: DEFAULT_SETTINGS }, serverNow());
        },
        onStartDiscussion: () => {
          playSfx('tap');
          return startDiscussion(roomCode, room, serverNow());
        },
        onLeave: leaveRoom,
      });
      if (onEnterShared3D) {
        const mp3dBtn = document.createElement('button');
        mp3dBtn.type = 'button';
        mp3dBtn.className = 'btn btn-secondary';
        mp3dBtn.textContent = 'Enter 3D Darjeeling Together';
        mp3dBtn.addEventListener('click', () => {
          playSfx('success');
          onEnterShared3D({ roomCode, uid, room });
        });
        return [lobbyNode, mp3dBtn];
      }
      return [lobbyNode];
    }

    if (phase === 'discussion') {
      return [
        renderDiscussionScreen({
          room,
          currentUid: uid,
          isHost,
          destinations: destinationsData,
          roles: rolesData,
          now: serverNow(),
          onVoteDestination: (destId) => {
            playSfx('tap');
            return submitVote(roomCode, 'destination', destId);
          },
          onPickRole: (roleId) => {
            playSfx('tap');
            return submitRolePick(roomCode, roleId);
          },
          onToggleReady: (ready) => {
            playSfx('tap');
            return setReady(roomCode, ready);
          },
          onSendChat: (text) => sendChatMessage(roomCode, text),
          chatDraft: draftChat,
          onChatDraftChange: (value) => {
            draftChat = value;
          },
          onLockAndReveal: () => {
            playSfx('success');
            return lockDiscussionAndReveal(roomCode, room);
          },
        }),
      ];
    }

    if (phase === 'reveal') {
      const destCard = destinationsData.find((d) => d.id === state.destination);
      return [
        renderRoleRevealCard({
          destinationName: destCard?.name ?? state.destination ?? 'Trip',
          startingBudget: state.startingBudget ?? DEFAULT_BASE_BUDGET,
          players,
          roles: rolesData,
          isHost,
          onContinue: () => {
            playSfx('tap');
            return startJourney(roomCode, room, serverNow());
          },
        }),
      ];
    }

    const meters = {
      money: state.money ?? 0,
      energy: state.energy ?? 0,
      fun: state.fun ?? 0,
      friendship: state.friendship ?? 0,
    };
    const startingBudget = state.startingBudget ?? DEFAULT_BASE_BUDGET;

    if (phase === 'rescue') {
      const rescue = getRescueById(state.rescueId);
      const card = document.createElement('section');
      card.className = 'card challenge-card anim-pop-in';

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
          btn.addEventListener('click', () => {
            playSfx(option.pass ? 'success' : 'warn');
            resolveRescueChoice(roomCode, room, option, serverNow());
          });
        }
        list.append(btn);
      }

      card.append(badge, text, list);
      return [renderMetersBar(meters, startingBudget), card];
    }

    if (phase === 'journey') {
      const challenge = findChallengeById(state.destination ?? 'darjeeling', state.challengeId);
      if (!challenge) {
        return [renderMetersBar(meters, startingBudget)];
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
        ? Math.max(0, Math.ceil((state.deadline - serverNow()) / 1000))
        : 0;
      timerBadge.textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
      topBar.append(voteStatus, timerBadge);

      const nodes = [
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
          selectedOptionId: myVote,
          onSelectOption: (option) => {
            playSfx('tap');
            return submitVote(roomCode, roundId, option.id);
          },
          onContinue: () => resolveCurrentEvent(roomCode, room, serverNow()),
          isFinalStep: false,
        }),
      ];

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
          pBtn.addEventListener('click', () => {
            playSfx('success');
            triggerRolePower(roomCode, room, roleId);
          });
          powerRow.append(pBtn);
        }

        powerBar.append(powerHeading, powerRow);
        nodes.push(powerBar);
      }

      if (isHost) {
        const resolveBtn = document.createElement('button');
        resolveBtn.type = 'button';
        resolveBtn.className = 'btn btn-primary';
        resolveBtn.textContent = 'Lock votes & continue';
        resolveBtn.addEventListener('click', () => {
          playSfx('success');
          resolveCurrentEvent(roomCode, room, serverNow());
        });
        nodes.push(resolveBtn);
      }

      const chatCard = document.createElement('section');
      chatCard.className = 'card';
      chatCard.append(
        renderChatBox({
          messages: toChatArray(room.chat),
          players,
          currentUid: uid,
          initialDraft: draftChat,
          onDraftChange: (value) => {
            draftChat = value;
          },
          onSend: (text) => sendChatMessage(roomCode, text),
        })
      );
      nodes.push(chatCard);
      return nodes;
    }

    return [
      renderReportScreen({
        meters,
        startingBudget,
        history: state.history ?? [],
        endedEarlyReason: state.endedEarlyReason ?? null,
        onPlayAgain: leaveRoom,
      }),
    ];
  }

  return { getHomeProps, renderNodes };
}
