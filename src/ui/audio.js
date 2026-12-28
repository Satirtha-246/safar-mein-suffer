const MUTE_STORAGE_KEY = 'sms-sound-muted';

let muted = readSavedMute();
let audioCtx = null;

/**
 * Read persisted mute preference safely.
 * @returns {boolean}
 */
function readSavedMute() {
  try {
    return globalThis.localStorage?.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Lazily return the Web Audio context if supported by the browser.
 * @returns {AudioContext | null}
 */
function getAudioContext() {
  if (muted) {
    return null;
  }
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) {
    return null;
  }
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Play a short gentle tone without external audio downloads.
 * @param {number} frequency
 * @param {number} durationSec
 * @param {OscillatorType} [type='sine']
 * @param {number} [volume=0.08]
 */
function playTone(frequency, durationSec, type = 'sine', volume = 0.08) {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec);
}

/**
 * Return whether sound effects are currently muted.
 * @returns {boolean}
 */
export function isMuted() {
  return muted;
}

/**
 * Toggle sound mute state and persist it in localStorage.
 * @returns {boolean}
 */
export function toggleMute() {
  muted = !muted;
  try {
    globalThis.localStorage?.setItem(MUTE_STORAGE_KEY, String(muted));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  return muted;
}

/**
 * Play a subtle UI sound effect.
 * @param {'tap' | 'success' | 'warn' | 'finish'} kind
 */
export function playSfx(kind) {
  if (kind === 'tap') {
    playTone(520, 0.07, 'sine', 0.05);
  } else if (kind === 'pin') {
    playTone(660, 0.09, 'sine', 0.07);
    setTimeout(() => playTone(880, 0.12, 'sine', 0.07), 60);
  } else if (kind === 'shutter') {
    playTone(980, 0.04, 'square', 0.05);
    setTimeout(() => playTone(420, 0.06, 'sine', 0.04), 45);
  } else if (kind === 'success') {
    playTone(587.33, 0.12, 'triangle', 0.08);
    setTimeout(() => playTone(783.99, 0.16, 'triangle', 0.08), 80);
  } else if (kind === 'warn') {
    playTone(220, 0.16, 'sawtooth', 0.04);
  } else if (kind === 'finish') {
    playTone(523.25, 0.12, 'triangle', 0.08);
    setTimeout(() => playTone(659.25, 0.12, 'triangle', 0.08), 90);
    setTimeout(() => playTone(783.99, 0.22, 'triangle', 0.09), 180);
  }
}

/**
 * Render a compact accessible mute toggle button.
 * @param {() => void} [onToggle]
 * @returns {HTMLButtonElement}
 */
export function renderMuteButton(onToggle) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mute-btn';

  function syncLabel() {
    btn.textContent = muted ? 'Sound: Off' : 'Sound: On';
    btn.setAttribute('aria-pressed', String(muted));
    btn.setAttribute('aria-label', muted ? 'Unmute sound effects' : 'Mute sound effects');
  }

  btn.addEventListener('click', () => {
    toggleMute();
    syncLabel();
    if (!muted) {
      playSfx('tap');
    }
    if (onToggle) {
      onToggle();
    }
  });

  syncLabel();
  return btn;
}
