/**
 * Create a small reactive store holding client room state.
 * Keeps UI screens decoupled from Firebase listeners.
 * @param {Partial<{
 *   uid: string | null,
 *   roomCode: string | null,
 *   room: Record<string, any> | null,
 *   error: string | null
 * }>} [initial={}]
 */
export function createStore(initial = {}) {
  let state = {
    uid: initial.uid ?? null,
    roomCode: initial.roomCode ?? null,
    room: initial.room ?? null,
    error: initial.error ?? null,
  };

  /** @type {Set<(nextState: typeof state) => void>} */
  const listeners = new Set();

  /**
   * Return the current snapshot of the store state.
   */
  function getState() {
    return state;
  }

  /**
   * Merge a patch into state and notify all subscribed listeners.
   * @param {Partial<typeof state>} patch
   */
  function setState(patch) {
    state = { ...state, ...patch };
    for (const listener of listeners) {
      listener(state);
    }
  }

  /**
   * Clear room data back to the initial signed-out/idle values.
   */
  function clearRoom() {
    setState({
      roomCode: null,
      room: null,
      error: null,
    });
  }

  /**
   * Subscribe to state changes. Returns an unsubscribe function.
   * @param {(nextState: typeof state) => void} listener
   * @returns {() => void}
   */
  function subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  /**
   * Return true if the current user is the room host.
   * @returns {boolean}
   */
  function isHost() {
    return Boolean(state.uid && state.room?.meta?.hostId === state.uid);
  }

  return {
    getState,
    setState,
    clearRoom,
    subscribe,
    isHost,
  };
}

export const appStore = createStore();
