/**
 * Tiny view helper that updates #overlay-layer cleanly while keeping #scene-layer mounted
 * and preserving chat input focus/caret across live multiplayer snapshots.
 * @param {HTMLElement} overlayLayer
 * @param {HTMLElement[]} nodes
 */
export function renderOverlay(overlayLayer, nodes) {
  const active = document.activeElement;
  const hadChatFocus = active?.classList?.contains('chat-input') ?? false;
  const prevCaret =
    hadChatFocus && active instanceof HTMLInputElement ? active.selectionStart : null;

  overlayLayer.replaceChildren(...nodes);

  if (hadChatFocus) {
    const nextInput = overlayLayer.querySelector('.chat-input');
    if (nextInput instanceof HTMLInputElement) {
      nextInput.focus();
      if (typeof prevCaret === 'number') {
        nextInput.setSelectionRange(prevCaret, prevCaret);
      }
    }
  }
}

/**
 * Create a minimal mode router ('home' | 'solo' | 'multiplayer').
 */
export function createRouter() {
  let mode = 'home';
  /** @type {Set<(nextMode: string) => void>} */
  const listeners = new Set();

  function getMode() {
    return mode;
  }

  /**
   * Switch active app mode and notify listeners.
   * @param {'home' | 'solo' | 'multiplayer'} nextMode
   */
  function setMode(nextMode) {
    mode = nextMode;
    for (const listener of listeners) {
      listener(mode);
    }
  }

  /**
   * Subscribe to mode transitions.
   * @param {(nextMode: string) => void} listener
   * @returns {() => void}
   */
  function subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return { getMode, setMode, subscribe };
}
