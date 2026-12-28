import {
  get,
  onDisconnect,
  onValue,
  push,
  ref,
  runTransaction,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from '../game/roomCode.js';
import { isValidStage, quantizeTransform } from '../game/stages.js';
import { ensureSignedIn } from './auth.js';
import { getFirebaseServices } from './config.js';

export const MAX_PLAYERS = 4;
export const MAX_CHAT_LENGTH = 200;
export const MAX_PLAYER_NAME_LENGTH = 24;

export const DEFAULT_SETTINGS = {
  roleMode: 'auto',
  budget: 'normal',
  days: 3,
  timer: 45,
  destinationMode: 'vote',
  discussionTime: 3,
};

/**
 * Clean and trim a player display name.
 * @param {string} rawName
 * @returns {string}
 */
function sanitizeName(rawName) {
  const cleaned = String(rawName ?? '')
    .trim()
    .slice(0, MAX_PLAYER_NAME_LENGTH);
  if (!cleaned) {
    throw new Error('Please enter your name.');
  }
  return cleaned;
}

/**
 * Generate a fresh seed value using Web Crypto when available.
 * @returns {number}
 */
function createRandomSeed() {
  if (globalThis.crypto?.getRandomValues) {
    const buffer = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buffer);
    return buffer[0];
  }
  return Date.now() >>> 0;
}

/**
 * Register presence for the current player so Firebase marks them offline on disconnect.
 * @param {string} code
 * @param {string} uid
 */
export async function attachPresence(code, uid) {
  const { db } = getFirebaseServices();
  const roomCode = normalizeRoomCode(code);
  const connectedRef = ref(db, `rooms/${roomCode}/players/${uid}/connected`);
  const lastSeenRef = ref(db, `rooms/${roomCode}/players/${uid}/lastSeen`);

  await onDisconnect(connectedRef).set(false);
  await onDisconnect(lastSeenRef).set(serverTimestamp());
  await update(ref(db, `rooms/${roomCode}/players/${uid}`), {
    connected: true,
    lastSeen: serverTimestamp(),
  });
}

/**
 * Create a new room and add the current user as the host.
 * Retries a few times if a generated 6-character code already exists.
 * @param {string} name
 * @param {Partial<typeof DEFAULT_SETTINGS>} [settings={}]
 * @returns {Promise<{ code: string, uid: string }>}
 */
export async function createRoom(name, settings = {}) {
  const playerName = sanitizeName(name);
  const user = await ensureSignedIn();
  const { db } = getFirebaseServices();

  const mergedSettings = {
    ...DEFAULT_SETTINGS,
    ...settings,
  };

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const seed = createRandomSeed();
    const code = generateRoomCode(`${seed}-${attempt}`);
    const roomRef = ref(db, `rooms/${code}`);
    const existing = await get(roomRef);
    if (existing.exists()) {
      continue;
    }

    await set(roomRef, {
      meta: {
        hostId: user.uid,
        status: 'lobby',
        createdAt: serverTimestamp(),
      },
      settings: mergedSettings,
      players: {
        [user.uid]: {
          name: playerName,
          choice: null,
          roles: {},
          connected: true,
          ready: false,
          lastSeen: serverTimestamp(),
        },
      },
      state: {
        phase: 'lobby',
        stage: 'planning-room',
        destination: null,
        day: 1,
        slot: 'morning',
        money: 0,
        energy: 100,
        fun: 50,
        friendship: 70,
        challengeId: null,
        deadline: null,
        seed,
      },
    });

    await attachPresence(code, user.uid);
    return { code, uid: user.uid };
  }

  throw new Error('Could not create a unique room code. Please try again.');
}

/**
 * Join an existing room by 6-character code.
 * Rejoining players keep their existing roles and data.
 * @param {string} rawCode
 * @param {string} name
 * @returns {Promise<{ code: string, uid: string, rejoined: boolean }>}
 */
export async function joinRoom(rawCode, name) {
  const code = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(code)) {
    throw new Error('Please enter a valid 6-character room code.');
  }

  const playerName = sanitizeName(name);
  const user = await ensureSignedIn();
  const { db } = getFirebaseServices();

  const roomSnap = await get(ref(db, `rooms/${code}`));
  if (!roomSnap.exists()) {
    throw new Error('Room not found. Double-check the 6-character code.');
  }

  const room = roomSnap.val();
  const players = room.players ?? {};
  const isReturningPlayer = Boolean(players[user.uid]);

  if (!isReturningPlayer) {
    if (room.meta?.status !== 'lobby') {
      throw new Error('This game has already started.');
    }
    if (Object.keys(players).length >= MAX_PLAYERS) {
      throw new Error('This room is full (maximum 4 players).');
    }

    await set(ref(db, `rooms/${code}/players/${user.uid}`), {
      name: playerName,
      choice: null,
      connected: true,
      ready: false,
      lastSeen: serverTimestamp(),
    });
  } else {
    await update(ref(db, `rooms/${code}/players/${user.uid}`), {
      name: playerName,
      connected: true,
      lastSeen: serverTimestamp(),
    });
  }

  await attachPresence(code, user.uid);
  return { code, uid: user.uid, rejoined: isReturningPlayer };
}

/**
 * Listen for live updates on a room node.
 * Returns an unsubscribe function to stop listening.
 * @param {string} rawCode
 * @param {(room: Record<string, any> | null) => void} callback
 * @param {(error: Error) => void} [onError]
 * @returns {() => void}
 */
export function watchRoom(rawCode, callback, onError) {
  const code = normalizeRoomCode(rawCode);
  const { db } = getFirebaseServices();
  const roomRef = ref(db, `rooms/${code}`);

  return onValue(
    roomRef,
    (snapshot) => {
      callback(snapshot.exists() ? snapshot.val() : null);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
    }
  );
}

/**
 * Update room settings (host only per database rules).
 * @param {string} code
 * @param {Partial<typeof DEFAULT_SETTINGS>} settingsPatch
 */
export async function updateSettings(code, settingsPatch) {
  const { db } = getFirebaseServices();
  await update(ref(db, `rooms/${normalizeRoomCode(code)}/settings`), settingsPatch);
}

/**
 * Save the current player's Ready toggle.
 * @param {string} code
 * @param {boolean} ready
 */
export async function setReady(code, ready) {
  const user = await ensureSignedIn();
  const { db } = getFirebaseServices();
  await set(ref(db, `rooms/${normalizeRoomCode(code)}/players/${user.uid}/ready`), Boolean(ready));
}

/**
 * Save the current player's preferred role pick during discussion.
 * @param {string} code
 * @param {string} roleId
 */
export async function submitRolePick(code, roleId) {
  const user = await ensureSignedIn();
  const { db } = getFirebaseServices();
  await set(ref(db, `rooms/${normalizeRoomCode(code)}/rolePicks/${user.uid}`), roleId);
}

/**
 * Save the current player's vote for a specific round.
 * @param {string} code
 * @param {string} roundId
 * @param {string} optionId
 */
export async function submitVote(code, roundId, optionId) {
  const user = await ensureSignedIn();
  const { db } = getFirebaseServices();
  await set(ref(db, `rooms/${normalizeRoomCode(code)}/votes/${roundId}/${user.uid}`), optionId);
}

/**
 * Send a plain-text chat message capped at 200 characters.
 * @param {string} code
 * @param {string} rawText
 */
export async function sendChatMessage(code, rawText) {
  const text = String(rawText ?? '').trim();
  if (!text) {
    return;
  }
  if (text.length > MAX_CHAT_LENGTH) {
    throw new Error(`Chat messages must be ${MAX_CHAT_LENGTH} characters or less.`);
  }

  const user = await ensureSignedIn();
  const { db } = getFirebaseServices();
  const chatRef = push(ref(db, `rooms/${normalizeRoomCode(code)}/chat`));
  await set(chatRef, {
    uid: user.uid,
    text,
    sentAt: serverTimestamp(),
  });
}

/**
 * Write the authoritative room state (host only per database rules).
 * @param {string} code
 * @param {Record<string, any>} nextState
 */
export async function writeState(code, nextState) {
  const { db } = getFirebaseServices();
  await update(ref(db, `rooms/${normalizeRoomCode(code)}/state`), nextState);
}

/**
 * Update room meta status (host only per database rules).
 * @param {string} code
 * @param {'lobby' | 'playing' | 'ended'} status
 */
export async function setRoomStatus(code, status) {
  const { db } = getFirebaseServices();
  await update(ref(db, `rooms/${normalizeRoomCode(code)}/meta`), { status });
}

/**
 * Save assigned role maps and reset ready flags for all players (host only).
 * @param {string} code
 * @param {Record<string, string[]>} assignedByUid
 */
export async function writePlayerRoles(code, assignedByUid) {
  const { db } = getFirebaseServices();
  const roomCode = normalizeRoomCode(code);
  /** @type {Record<string, any>} */
  const updates = {};

  for (const [uid, roleIds] of Object.entries(assignedByUid)) {
    /** @type {Record<string, boolean>} */
    const roleMap = {};
    for (const roleId of roleIds) {
      roleMap[roleId] = true;
    }
    updates[`rooms/${roomCode}/players/${uid}/roles`] = roleMap;
    updates[`rooms/${roomCode}/players/${uid}/ready`] = false;
  }

  await update(ref(db), updates);
}

/**
 * Update the server-synced team journey stage (host only per database rules).
 * @param {string} code
 * @param {string} stageId
 */
export async function setStage(code, stageId) {
  if (!isValidStage(stageId)) {
    throw new Error(`Invalid stage "${stageId}".`);
  }
  const { db } = getFirebaseServices();
  await set(ref(db, `rooms/${normalizeRoomCode(code)}/state/stage`), stageId);
}

/**
 * Broadcast quantized player coordinates for live 3D multiplayer sync (~8 Hz).
 * @param {string} code
 * @param {string} uid
 * @param {{ x: number, z: number, yaw: number }} pos
 */
export async function updatePlayerTransform(code, uid, pos) {
  const { db } = getFirebaseServices();
  await set(ref(db, `rooms/${normalizeRoomCode(code)}/players/${uid}/pos`), quantizeTransform(pos));
}

/**
 * Remove the local player's position node on explicit leave (so stale avatars clear quickly).
 * @param {string} code
 * @param {string} uid
 */
export async function clearPlayerTransform(code, uid) {
  const { db } = getFirebaseServices();
  await set(ref(db, `rooms/${normalizeRoomCode(code)}/players/${uid}/pos`), null);
}

/**
 * Listen to Firebase server clock offset so countdown timers stay synced across phones.
 * @param {(offsetMs: number) => void} callback
 * @returns {() => void}
 */
export function watchServerTimeOffset(callback) {
  const { db } = getFirebaseServices();
  const offsetRef = ref(db, '.info/serverTimeOffset');
  return onValue(offsetRef, (snapshot) => {
    const value = snapshot.val();
    callback(typeof value === 'number' ? value : 0);
  });
}

/**
 * Attempt to claim host ownership if the previous host disconnected.
 * Uses a transaction so two players do not overwrite each other cleanly.
 * @param {string} code
 * @param {string} expectedOldHostId
 * @returns {Promise<boolean>}
 */
export async function claimHost(code, expectedOldHostId) {
  const user = await ensureSignedIn();
  const { db } = getFirebaseServices();
  const hostIdRef = ref(db, `rooms/${normalizeRoomCode(code)}/meta/hostId`);

  const result = await runTransaction(hostIdRef, (currentHostId) => {
    if (currentHostId === expectedOldHostId) {
      return user.uid;
    }
    return undefined;
  });
  return result.committed;
}
