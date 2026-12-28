import darjeelingHub from '../content/hubs/darjeeling.json' with { type: 'json' };
import {
  calculateStartingEconomy,
  calculateV2Score,
  resolveVendorAction,
} from '../game/economy.js';
import { clampMeter } from '../game/meters.js';
import { createRng } from '../game/rng.js';
import { playSfx } from '../ui/audio.js';
import { renderVirtualJoystick } from '../ui/components/joystick.js';
import { mountTopDownFallback } from '../world2d/topDownCanvas.js';

const ROLE_SWITCH = [
  { id: 'leader', label: 'Leader' },
  { id: 'cashier', label: 'Cashier' },
  { id: 'foodie', label: 'Foodie' },
  { id: 'health-guard', label: 'Health' },
];

/**
 * Check whether the browser supports WebGL before attempting to load Three.js.
 * @returns {boolean}
 */
function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Controller for the v2 Darjeeling 3D Third-Person Vertical Slice.
 * Lazy-loads Three.js on demand and falls back smoothly to 2D Canvas.
 * @param {{ sceneLayer: HTMLElement, hudLayer: HTMLElement, onExit: () => void }} options
 */
export function createWorldController({ sceneLayer, hudLayer, onExit }) {
  const rng = createRng('v2-darjeeling-slice');
  const startEcon = calculateStartingEconomy(darjeelingHub.baseBudget, 'normal');

  let rendererHandle = null;
  let active = false;
  let use2D = !supportsWebGL();
  let activeRole = 'leader';
  let activeStation = null;
  let money = startEcon.dayOneMoney;
  let fun = 55;
  let friendship = 68;
  let objectivesDone = 0;
  let toastText = 'Use joystick or WASD to explore Darjeeling!';
  let debugStats = '';
  let keysPressed = new Set();
  let joyInput = { dx: 0, dz: 0 };
  let worldHudRoot = null;
  let moneyPill = null;
  let staminaPill = null;
  let toastEl = null;
  let actionBtn = null;
  let modeBtn = null;
  let debugEl = null;
  let staminaPoll = null;
  let vendorPanel = null;

  function syncInput() {
    if (!rendererHandle) {
      return;
    }
    let dx = joyInput.dx;
    let dz = joyInput.dz;
    if (keysPressed.has('ArrowLeft') || keysPressed.has('KeyA')) dx -= 1;
    if (keysPressed.has('ArrowRight') || keysPressed.has('KeyD')) dx += 1;
    if (keysPressed.has('ArrowUp') || keysPressed.has('KeyW')) dz -= 1;
    if (keysPressed.has('ArrowDown') || keysPressed.has('KeyS')) dz += 1;
    const sprint = keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight');
    rendererHandle.setInput({ dx, dz, sprint });
  }

  function showToast(message) {
    toastText = message;
    if (toastEl) {
      toastEl.textContent = message;
    }
  }

  function refreshHud() {
    if (moneyPill) {
      moneyPill.textContent = `₹${money.toLocaleString('en-IN')} · Fun ${fun} · Fr ${friendship}`;
    }
    if (staminaPill && rendererHandle) {
      const stamina = Math.round(rendererHandle.getPlayer().stamina ?? 100);
      staminaPill.textContent = `Stamina ${stamina}%`;
    }
    if (actionBtn) {
      if (activeStation) {
        actionBtn.disabled = false;
        actionBtn.textContent = activeStation.actionLabel;
      } else {
        actionBtn.disabled = true;
        actionBtn.textContent = 'Walk to a station';
      }
    }
    if (modeBtn) {
      modeBtn.textContent = use2D ? 'Switch to 3D' : '2D Mode';
    }
    if (debugEl) {
      debugEl.textContent = debugStats;
    }
  }

  function closeVendorPanel() {
    if (vendorPanel?.parentNode) {
      vendorPanel.parentNode.removeChild(vendorPanel);
    }
    vendorPanel = null;
  }

  function openVendorPanel(station) {
    closeVendorPanel();
    const flaggedScam = rng.next() < (station.scamChance ?? 0.4);
    const panel = document.createElement('div');
    panel.className = 'card world-modal anim-pop-in';

    const heading = document.createElement('h3');
    heading.className = 'world-modal-title';
    heading.textContent = flaggedScam
      ? `${station.label}: Suspicious bill ₹${station.cost}!`
      : `${station.label}: Fair bill ₹${station.cost}`;

    const btnRow = document.createElement('div');
    btnRow.className = 'world-modal-actions';

    for (const choice of [
      { id: 'discount', label: 'Flash Discount (-25%)', cls: 'btn btn-primary' },
      { id: 'approve', label: 'Approve Bill', cls: 'btn btn-secondary' },
      { id: 'veto', label: 'Veto / Walk Away', cls: 'btn btn-ghost' },
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = choice.cls;
      b.textContent = choice.label;
      b.addEventListener('click', () => {
        const res = resolveVendorAction({
          money,
          friendship,
          price: station.cost,
          flaggedScam,
          action: choice.id,
        });
        money = res.money;
        friendship = res.friendship;
        objectivesDone += 1;
        playSfx(res.saved >= 0 ? 'success' : 'warn');
        showToast(res.message);
        closeVendorPanel();
        refreshHud();
      });
      btnRow.append(b);
    }

    panel.append(heading, btnRow);
    worldHudRoot?.append(panel);
    vendorPanel = panel;
  }

  function handleAction() {
    if (!activeStation || !rendererHandle) {
      return;
    }

    if (activeStation.id === 'jacket-shop') {
      playSfx('tap');
      openVendorPanel(activeStation);
      return;
    }

    if (activeStation.id === 'map-board') {
      friendship = clampMeter(friendship + 8, 0, 100);
      fun = clampMeter(fun + 5, 0, 100);
      objectivesDone += 1;
      playSfx('success');
      showToast('Leader pinned a scenic route! (+8 Friend, +5 Fun)');
    } else if (activeStation.id === 'momo-stall') {
      if (money < activeStation.cost) {
        playSfx('warn');
        showToast('Not enough money for momos!');
        return;
      }
      money -= activeStation.cost;
      fun = clampMeter(fun + 10, 0, 100);
      rendererHandle.refillStamina(18);
      objectivesDone += 1;
      playSfx('success');
      showToast('Hot momos served! (-₹400, +18 Stamina, +10 Fun)');
    } else if (activeStation.id === 'med-tent') {
      if (money < activeStation.cost) {
        playSfx('warn');
        showToast('Not enough money for ginger tea!');
        return;
      }
      money -= activeStation.cost;
      rendererHandle.refillStamina(28);
      objectivesDone += 1;
      playSfx('success');
      showToast('Ginger tea & first aid! (-₹150, +28 Stamina)');
    } else if (activeStation.id === 'departure-gate') {
      const avgStamina = Math.round(rendererHandle.getPlayer().stamina ?? 100);
      const res = calculateV2Score({
        money,
        dayOneMoney: startEcon.dayOneMoney,
        avgStamina,
        fun,
        friendship,
        objectivesDone,
      });
      playSfx('finish');
      showToast(`Day complete! Score ${res.score} — ${res.rating}`);
    }
    refreshHud();
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'KeyE' || event.code === 'Space') {
      handleAction();
      return;
    }
    keysPressed.add(event.code);
    syncInput();
  }

  function onKeyUp(event) {
    keysPressed.delete(event.code);
    syncInput();
  }

  async function mountScene() {
    if (rendererHandle) {
      rendererHandle.dispose();
      rendererHandle = null;
    }

    if (use2D) {
      rendererHandle = mountTopDownFallback({
        container: sceneLayer,
        hub: darjeelingHub,
        initialRole: activeRole,
        onStationChange: (st) => {
          activeStation = st;
          if (!st) {
            closeVendorPanel();
          }
          refreshHud();
        },
      });
      syncInput();
      refreshHud();
      return;
    }

    showToast('Loading 3D Darjeeling...');
    try {
      const { mountDarjeelingScene } = await import('../world3d/darjeelingScene.js');
      if (!active) {
        return;
      }
      const wantsDebug = new URLSearchParams(window.location.search).get('debug') === '1';
      rendererHandle = mountDarjeelingScene({
        container: sceneLayer,
        hub: darjeelingHub,
        initialRole: activeRole,
        lowQuality: false,
        onStationChange: (st) => {
          activeStation = st;
          if (!st) {
            closeVendorPanel();
          }
          refreshHud();
        },
        onDebugStats: wantsDebug
          ? (stats) => {
              debugStats = `${stats.fps} FPS · ${stats.drawCalls} calls · ${stats.triangles} tris`;
              if (debugEl) {
                debugEl.textContent = debugStats;
              }
            }
          : undefined,
        onContextLost: () => {
          use2D = true;
          showToast('WebGL lost — switched to 2D map!');
          mountScene();
        },
      });
      showToast('Walk with joystick / WASD. Drag sky to orbit!');
      syncInput();
      refreshHud();
    } catch {
      use2D = true;
      showToast('3D unavailable — using 2D top-down map!');
      mountScene();
    }
  }

  function buildHud() {
    const wrap = document.createElement('div');
    wrap.className = 'world-hud';

    const topRow = document.createElement('div');
    topRow.className = 'world-top-row';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'mute-btn';
    backBtn.textContent = '← Home';
    backBtn.addEventListener('click', () => {
      playSfx('tap');
      stop();
      onExit();
    });

    moneyPill = document.createElement('span');
    moneyPill.className = 'world-pill';

    modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.className = 'mute-btn';
    modeBtn.addEventListener('click', () => {
      playSfx('tap');
      use2D = !use2D;
      mountScene();
    });

    topRow.append(backBtn, moneyPill, modeBtn);

    const roleRow = document.createElement('div');
    roleRow.className = 'world-role-row';
    for (const r of ROLE_SWITCH) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = r.id === activeRole ? 'world-role-btn world-role-active' : 'world-role-btn';
      btn.textContent = r.label;
      btn.addEventListener('click', () => {
        activeRole = r.id;
        rendererHandle?.setRole(activeRole);
        playSfx('tap');
        roleRow.querySelectorAll('button').forEach((el, idx) => {
          el.classList.toggle('world-role-active', ROLE_SWITCH[idx].id === activeRole);
        });
      });
      roleRow.append(btn);
    }

    staminaPill = document.createElement('span');
    staminaPill.className = 'world-stamina-pill';
    roleRow.append(staminaPill);

    toastEl = document.createElement('div');
    toastEl.className = 'world-toast';
    toastEl.textContent = toastText;

    debugEl = document.createElement('div');
    debugEl.className = 'world-debug';

    const controlsRow = document.createElement('div');
    controlsRow.className = 'world-controls-row';

    const joystick = renderVirtualJoystick((vec) => {
      joyInput = vec;
      syncInput();
    });

    actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'btn btn-primary world-action-btn';
    actionBtn.disabled = true;
    actionBtn.textContent = 'Walk to a station';
    actionBtn.addEventListener('click', handleAction);

    controlsRow.append(joystick, actionBtn);
    wrap.append(topRow, roleRow, toastEl, debugEl, controlsRow);
    return wrap;
  }

  async function start() {
    active = true;
    money = startEcon.dayOneMoney;
    fun = 55;
    friendship = 68;
    objectivesDone = 0;
    keysPressed = new Set();
    joyInput = { dx: 0, dz: 0 };

    sceneLayer.classList.add('scene-layer-active');
    worldHudRoot = buildHud();
    hudLayer.append(worldHudRoot);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    staminaPoll = setInterval(refreshHud, 250);

    await mountScene();
  }

  function stop() {
    active = false;
    closeVendorPanel();
    if (staminaPoll) {
      clearInterval(staminaPoll);
      staminaPoll = null;
    }
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    if (rendererHandle) {
      rendererHandle.dispose();
      rendererHandle = null;
    }
    sceneLayer.classList.remove('scene-layer-active');
    if (worldHudRoot?.parentNode) {
      worldHudRoot.parentNode.removeChild(worldHudRoot);
    }
    worldHudRoot = null;
  }

  return { start, stop };
}
