import { HUB_BY_ID } from '../content/hubs/index.js';
import missionsData from '../content/missions.json' with { type: 'json' };
import rolesV2 from '../content/rolesV2.json' with { type: 'json' };
import { clearPlayerTransform, setStage, updatePlayerTransform } from '../firebase/rooms.js';
import {
  calculateStartingEconomy,
  calculateV2Score,
  resolveVendorAction,
} from '../game/economy.js';
import { clampMeter } from '../game/meters.js';
import { createRng } from '../game/rng.js';
import { getNextStage, getStageMeta, shouldSendTransform } from '../game/stages.js';
import { savePostcard } from '../storage/albumDb.js';
import { playSfx } from '../ui/audio.js';
import { renderVirtualJoystick } from '../ui/components/joystick.js';
import { createMinimap } from '../ui/components/minimap.js';
import { mountTopDownFallback } from '../world2d/topDownCanvas.js';

const QUICK_EMOTES = ['Hi!', 'Tea?', 'Help!', 'Scam!'];
const CHARACTER_CHOICES = [
  { id: 'boy_1', label: 'Aarav (B)' },
  { id: 'boy_2', label: 'Kabir (B)' },
  { id: 'boy_3', label: 'Rohan (B)' },
  { id: 'girl_1', label: 'Meera (G)' },
  { id: 'girl_2', label: 'Ananya (G)' },
  { id: 'girl_3', label: 'Diya (G)' },
];

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Unified v2 3D/2D Adventure Controller supporting all 6 biomes, all 9 distinct
 * physical role stations, Negotiator sweet-spot timing bar, Luggage rack balancer,
 * live Photographer PNG postcard capture -> IndexedDB Trip Album, emotes & missions!
 * @param {{ sceneLayer: HTMLElement, hudLayer: HTMLElement, onExit: () => void }} options
 */
export function createWorldController({ sceneLayer, hudLayer, onExit }) {
  let rng = createRng('v2-adventure');
  let hub = HUB_BY_ID.darjeeling;
  let difficulty = 'normal';
  let startEcon = calculateStartingEconomy(hub.baseBudget, difficulty);

  let rendererHandle = null;
  let active = false;
  let use2D = !supportsWebGL();
  let activeRole = 'leader';
  let activeCharId = 'boy_1';
  let activeStation = null;
  let money = startEcon.dayOneMoney;
  let fun = 55;
  let friendship = 68;
  let objectivesDone = 0;
  let claimedSecrets = new Set();
  let mission = missionsData[0];
  let toastText = 'Left stick / WASD move · Drag anywhere 360° · Scroll zoom';
  let debugStats = '';
  let keysPressed = new Set();
  let joyInput = { dx: 0, dz: 0 };
  let mobileSprint = false;
  let worldHudRoot = null;
  let moneyPill = null;
  let staminaPill = null;
  let toastEl = null;
  let actionBtn = null;
  let modeBtn = null;
  let debugEl = null;
  let sprintBtn = null;
  let driveBtn = null;
  let dangerBanner = null;
  let elimOverlay = null;
  let vehicleState = {
    driving: false,
    canEnter: false,
    speedKmh: 0,
    vehicleName: null,
    needsRent: false,
    rentCost: 0,
  };
  let staminaPoll = null;
  let activeModal = null;
  let haggleRaf = 0;
  let minimap = null;
  let zoneLoopLabel = '';
  let mpSession = null; // { roomCode, uid, room }
  let lastSentPos = null;
  let lastSentAt = 0;
  let stagePill = null;
  let nextStageBtn = null;

  function syncRoomUi() {
    if (!mpSession?.room) {
      if (stagePill) stagePill.hidden = true;
      if (nextStageBtn) nextStageBtn.hidden = true;
      return;
    }
    const stageId = mpSession.room.state?.stage ?? 'planning-room';
    const meta = getStageMeta(stageId);
    const players = mpSession.room.players ?? {};
    const onlineCount = Object.values(players).filter((p) => p.connected !== false).length;
    const isHost = mpSession.room.meta?.hostId === mpSession.uid;

    if (stagePill) {
      stagePill.hidden = false;
      stagePill.textContent = `${meta.label} · ${onlineCount}/${Object.keys(players).length} online`;
    }
    if (nextStageBtn) {
      const nextId = getNextStage(stageId);
      nextStageBtn.hidden = !isHost || !nextId;
      if (nextId) {
        nextStageBtn.textContent = `Next: ${getStageMeta(nextId).label} →`;
      }
    }
  }

  function syncRoom(room) {
    if (!mpSession) return;
    if (!room) {
      showToast('Room closed — returning home.');
      stop();
      onExit();
      return;
    }
    mpSession.room = room;
    rendererHandle?.syncRemotePlayers?.(room.players ?? {}, mpSession.uid);
    syncRoomUi();
  }

  function syncInput() {
    if (!rendererHandle) return;
    let dx = joyInput.dx;
    let dz = joyInput.dz;
    if (keysPressed.has('ArrowLeft') || keysPressed.has('KeyA')) dx -= 1;
    if (keysPressed.has('ArrowRight') || keysPressed.has('KeyD')) dx += 1;
    if (keysPressed.has('ArrowUp') || keysPressed.has('KeyW')) dz -= 1;
    if (keysPressed.has('ArrowDown') || keysPressed.has('KeyS')) dz += 1;
    const sprint = mobileSprint || keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight');
    rendererHandle.setInput({ dx, dz, sprint });
  }

  function showToast(message) {
    toastText = message;
    if (toastEl) toastEl.textContent = message;
  }

  function closeModal() {
    if (haggleRaf) {
      cancelAnimationFrame(haggleRaf);
      haggleRaf = 0;
    }
    if (activeModal?.parentNode) activeModal.parentNode.removeChild(activeModal);
    activeModal = null;
  }

  function refreshHud() {
    if (moneyPill) {
      moneyPill.textContent = `₹${money.toLocaleString('en-IN')} · F:${fun} · Fr:${friendship}`;
    }
    if (staminaPill && rendererHandle) {
      const player = rendererHandle.getPlayer();
      const stamina = Math.round(player.stamina ?? 100);
      if (vehicleState.driving) {
        staminaPill.textContent = `${vehicleState.vehicleName} · ${vehicleState.speedKmh} km/h`;
      } else {
        const guide = rendererHandle.getGuidance?.();
        staminaPill.textContent = guide
          ? `Stamina ${stamina}% · ${guide.label} ${guide.dist} m`
          : `Stamina ${stamina}%${zoneLoopLabel}`;
      }
      minimap?.update(player);
    }
    if (driveBtn) {
      if (vehicleState.driving) {
        driveBtn.hidden = false;
        driveBtn.textContent = 'Exit';
      } else if (vehicleState.canEnter) {
        driveBtn.hidden = false;
        driveBtn.textContent = vehicleState.needsRent
          ? `Rent ${vehicleState.vehicleName} (₹${vehicleState.rentCost})`
          : `Drive ${vehicleState.vehicleName}`;
      } else {
        driveBtn.hidden = true;
      }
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
    if (modeBtn) modeBtn.textContent = use2D ? '3D Mode' : '2D Mode';
    if (debugEl) debugEl.textContent = debugStats;
  }

  function openVendorPanel(station) {
    closeModal();
    const flaggedScam = rng.next() < (station.scamChance ?? 0.45);
    const panel = document.createElement('div');
    panel.className = 'card world-modal anim-pop-in';
    const heading = document.createElement('h3');
    heading.className = 'world-modal-title';
    heading.textContent = flaggedScam
      ? `${station.label}: Suspicious bill ₹${station.cost}!`
      : `${station.label}: Fair bill ₹${station.cost}`;
    const btnRow = document.createElement('div');
    btnRow.className = 'world-modal-actions';
    for (const c of [
      { id: 'discount', label: 'Flash Discount (-25%)', cls: 'btn btn-primary' },
      { id: 'approve', label: 'Approve Bill', cls: 'btn btn-secondary' },
      { id: 'veto', label: 'Veto / Walk Away', cls: 'btn btn-ghost' },
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = c.cls;
      b.textContent = c.label;
      b.addEventListener('click', () => {
        const res = resolveVendorAction({
          money,
          friendship,
          price: station.cost,
          flaggedScam,
          action: c.id,
        });
        money = res.money;
        friendship = res.friendship;
        objectivesDone += 1;
        playSfx(res.saved >= 0 ? 'success' : 'warn');
        showToast(res.message);
        closeModal();
        refreshHud();
      });
      btnRow.append(b);
    }
    panel.append(heading, btnRow);
    worldHudRoot?.append(panel);
    activeModal = panel;
  }

  function openNegotiatorBar(station) {
    closeModal();
    const panel = document.createElement('div');
    panel.className = 'card world-modal anim-pop-in';
    const heading = document.createElement('h3');
    heading.className = 'world-modal-title';
    heading.textContent = `${station.label}: Stop marker in green!`;

    const bar = document.createElement('div');
    bar.className = 'haggle-track';
    const sweet = document.createElement('div');
    sweet.className = 'haggle-sweet';
    const cursor = document.createElement('div');
    cursor.className = 'haggle-cursor';
    bar.append(sweet, cursor);

    let pos = 0;
    let dir = 1;
    function step() {
      pos += dir * 1.9;
      if (pos >= 100) {
        pos = 100;
        dir = -1;
      } else if (pos <= 0) {
        pos = 0;
        dir = 1;
      }
      cursor.style.left = `${pos}%`;
      haggleRaf = requestAnimationFrame(step);
    }
    haggleRaf = requestAnimationFrame(step);

    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'btn btn-primary';
    stopBtn.textContent = 'LOCK OFFER!';
    stopBtn.addEventListener('click', () => {
      const hitSweet = pos >= 36 && pos <= 64;
      const cost = hitSweet ? Math.round(station.cost * 0.6) : station.cost;
      money = Math.max(0, money - cost);
      fun = clampMeter(fun + (hitSweet ? 12 : 2), 0, 100);
      objectivesDone += 1;
      playSfx(hitSweet ? 'success' : 'warn');
      showToast(
        hitSweet
          ? `SWEET DEAL! Paid ₹${cost} (-40%!) +12 Fun`
          : `Missed sweet spot — paid ₹${cost}.`
      );
      closeModal();
      refreshHud();
    });

    panel.append(heading, bar, stopBtn);
    worldHudRoot?.append(panel);
    activeModal = panel;
  }

  function openLuggagePanel(station) {
    closeModal();
    const panel = document.createElement('div');
    panel.className = 'card world-modal anim-pop-in';
    const heading = document.createElement('h3');
    heading.className = 'world-modal-title';
    heading.textContent = `${station.label}: Balance 3 bags (max 10 kg)`;

    const bags = [
      { label: 'Suitcase', kg: 5 },
      { label: 'Tea Box', kg: 2 },
      { label: 'Daypack', kg: 3 },
      { label: 'Hair Dryer', kg: 4 },
    ];
    const picked = new Set();
    const grid = document.createElement('div');
    grid.className = 'pack-grid';
    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn btn-primary';
    confirmBtn.textContent = 'Strap rack (0/10 kg)';

    for (const bag of bags) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pack-item-btn';
      b.textContent = `${bag.label} (${bag.kg} kg)`;
      b.addEventListener('click', () => {
        if (picked.has(bag.label)) picked.delete(bag.label);
        else picked.add(bag.label);
        b.classList.toggle('pack-item-active', picked.has(bag.label));
        const total = bags.filter((x) => picked.has(x.label)).reduce((s, x) => s + x.kg, 0);
        confirmBtn.textContent = `Strap rack (${total}/10 kg)`;
      });
      grid.append(b);
    }

    confirmBtn.addEventListener('click', () => {
      const total = bags.filter((x) => picked.has(x.label)).reduce((s, x) => s + x.kg, 0);
      if (total > 10) {
        friendship = clampMeter(friendship - 4, 0, 100);
        playSfx('warn');
        showToast(`Rack overloaded (${total} kg)! Bags wobbled.`);
      } else if (total >= 7) {
        friendship = clampMeter(friendship + 8, 0, 100);
        objectivesDone += 1;
        playSfx('success');
        showToast(`Balanced ${total}/10 kg perfectly! (+8 Friend)`);
      } else {
        playSfx('tap');
        showToast(`Strapped light (${total}/10 kg).`);
      }
      closeModal();
      refreshHud();
    });

    panel.append(heading, grid, confirmBtn);
    worldHudRoot?.append(panel);
    activeModal = panel;
  }

  async function handleAction() {
    if (!activeStation || !rendererHandle) return;
    const st = activeStation;

    if (st.role === 'travel' && st.targetZoneId) {
      playSfx('pin');
      await travelToZone(st.targetZoneId);
      return;
    }
    if (st.role === 'cashier') {
      playSfx('tap');
      openVendorPanel(st);
      return;
    }
    if (st.role === 'negotiator') {
      playSfx('tap');
      openNegotiatorBar(st);
      return;
    }
    if (st.role === 'luggage-manager') {
      playSfx('tap');
      openLuggagePanel(st);
      return;
    }
    if (st.role === 'photographer') {
      const shot = rendererHandle.capturePostcard?.();
      playSfx('shutter');
      fun = clampMeter(fun + 12, 0, 100);
      friendship = clampMeter(friendship + 6, 0, 100);
      objectivesDone += 1;
      if (shot) {
        const saved = await savePostcard({
          destination: hub.name,
          role: activeRole,
          caption: st.label,
          imageUrl: shot,
        });
        showToast(
          saved
            ? 'Postcard saved to Trip Album! (+12 Fun)'
            : 'Snapshot taken! (+12 Fun, Album unavailable)'
        );
      } else {
        showToast('Switch to 3D Mode to save live postcards! (+12 Fun)');
      }
    } else if (st.role === 'explorer') {
      if (claimedSecrets.has(st.id)) {
        playSfx('tap');
        showToast('Secret crate already claimed!');
      } else {
        claimedSecrets.add(st.id);
        money += 500;
        fun = clampMeter(fun + 10, 0, 100);
        objectivesDone += 1;
        playSfx('success');
        showToast('Secret trail bonus found! (+₹500, +10 Fun)');
      }
    } else if (st.role === 'navigator') {
      fun = clampMeter(fun + 8, 0, 100);
      friendship = clampMeter(friendship + 8, 0, 100);
      objectivesDone += 1;
      playSfx('pin');
      showToast('Beacon lit — safe path marked for the team!');
    } else if (st.role === 'leader') {
      friendship = clampMeter(friendship + 8, 0, 100);
      fun = clampMeter(fun + 5, 0, 100);
      objectivesDone += 1;
      playSfx('pin');
      showToast('Route pin dropped! (+8 Friend, +5 Fun)');
    } else if (st.role === 'foodie') {
      if (money < st.cost) {
        playSfx('warn');
        showToast('Not enough money for food!');
        return;
      }
      money -= st.cost;
      fun = clampMeter(fun + 10, 0, 100);
      rendererHandle.refillStamina(18);
      objectivesDone += 1;
      playSfx('success');
      showToast(`Served fresh food! (-₹${st.cost}, +18 Stamina)`);
    } else if (st.role === 'health-guard') {
      if (money < st.cost) {
        playSfx('warn');
        showToast('Not enough money for first aid!');
        return;
      }
      money -= st.cost;
      rendererHandle.refillStamina(28);
      objectivesDone += 1;
      playSfx('success');
      showToast(`Team revived! (-₹${st.cost}, +28 Stamina)`);
    } else if (st.id === 'departure-gate') {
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
      showToast(`Trip Score: ${res.score} — ${res.rating}!`);
    }
    refreshHud();
  }

  function tryToggleVehicle() {
    if (!rendererHandle?.toggleVehicle) return;
    const res = rendererHandle.toggleVehicle((cost, name) => {
      if (money < cost) {
        playSfx('warn');
        showToast(`Need ₹${cost} to rent ${name}!`);
        return false;
      }
      money -= cost;
      playSfx('success');
      showToast(`Rented ${name}! (-₹${cost}) · Use WASD / stick to drive!`);
      return true;
    });
    if (res?.entered) {
      playSfx('pin');
      showToast(`Driving ${res.name}! Press E / Exit to park & walk.`);
    }
    refreshHud();
  }

  function showElimination(reason) {
    if (elimOverlay) return;
    playSfx('warn');
    const ov = document.createElement('div');
    ov.className = 'world-elim-overlay';
    const card = document.createElement('div');
    card.className = 'card world-elim-card anim-pop-in';
    const h = document.createElement('h2');
    h.textContent = 'ELIMINATED!';
    const p = document.createElement('p');
    p.textContent = reason || 'Failed to return to the safe Darjeeling route.';
    const row = document.createElement('div');
    row.className = 'world-modal-actions';
    const respawnBtn = document.createElement('button');
    respawnBtn.type = 'button';
    respawnBtn.className = 'btn btn-primary';
    respawnBtn.textContent = 'Respawn at Ghum';
    respawnBtn.addEventListener('click', () => {
      ov.remove();
      elimOverlay = null;
      rendererHandle?.respawn?.();
      refreshHud();
    });
    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'btn btn-secondary';
    exitBtn.textContent = 'Exit to Home';
    exitBtn.addEventListener('click', () => {
      ov.remove();
      elimOverlay = null;
      stop();
      onExit();
    });
    row.append(respawnBtn, exitBtn);
    card.append(h, p, row);
    ov.append(card);
    worldHudRoot?.append(ov);
    elimOverlay = ov;
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'KeyE') {
      if (vehicleState.driving || vehicleState.canEnter) {
        tryToggleVehicle();
        return;
      }
      handleAction();
      return;
    }
    if (event.code === 'Space') {
      if (activeStation) handleAction();
      else rendererHandle?.jump?.();
      return;
    }
    if (event.code === 'KeyL') {
      const on = rendererHandle?.toggleLights?.();
      playSfx('tap');
      showToast(on ? 'Headlights ON' : 'Headlights OFF');
      return;
    }
    if (event.code === 'KeyH') {
      rendererHandle?.honk?.();
      return;
    }
    keysPressed.add(event.code);
    syncInput();
  }

  function onKeyUp(event) {
    keysPressed.delete(event.code);
    syncInput();
  }

  async function travelToZone(nextZoneId) {
    hub = HUB_BY_ID[nextZoneId] ?? HUB_BY_ID.darjeeling;
    activeStation = null;
    zoneLoopLabel = '';
    closeModal();
    showToast(`Traveling to ${hub.name}...`);
    await mountScene();
  }

  async function mountScene() {
    if (rendererHandle) {
      rendererHandle.dispose();
      rendererHandle = null;
    }

    if (use2D) {
      rendererHandle = mountTopDownFallback({
        container: sceneLayer,
        hub,
        initialRole: activeRole,
        onStationChange: (st) => {
          activeStation = st;
          if (!st) closeModal();
          refreshHud();
        },
      });
      minimap?.setZoneData({
        halfExtent: hub.halfExtent ?? 40,
        stations: hub.stations ?? [],
        roadPts: [],
        connectorPts: [],
      });
      syncInput();
      refreshHud();
      return;
    }

    showToast(`Streaming ${hub.name} open world...`);
    try {
      const { mountWorldScene } = await import('../world3d/worldScene.js');
      if (!active) return;
      const wantsDebug = new URLSearchParams(window.location.search).get('debug') === '1';
      rendererHandle = mountWorldScene({
        container: sceneLayer,
        hub,
        initialRole: activeRole,
        playerName: mpSession?.room?.players?.[mpSession.uid]?.name ?? 'You',
        lowQuality: false,
        onProgress: (msg) => showToast(msg),
        onTransform: mpSession
          ? (pos) => {
              const now = performance.now();
              if (!shouldSendTransform(lastSentPos, pos, now, lastSentAt)) {
                return;
              }
              lastSentPos = { x: pos.x, z: pos.z, yaw: pos.yaw };
              lastSentAt = now;
              updatePlayerTransform(mpSession.roomCode, mpSession.uid, pos).catch(() => {});
            }
          : undefined,
        onZoneLoaded: (info) => {
          const mins = Math.max(1, Math.round(info.loopLength / (5.2 * 60)));
          zoneLoopLabel = ` · ${(info.loopLength / 1000).toFixed(1)} km loop (~${mins} min)`;
          minimap?.setZoneData({
            halfExtent: info.halfExtent,
            stations: info.stations,
            roadPts: info.roadPts,
            connectorPts: info.connectorPts,
          });
          showToast(
            `${info.zoneName} · ${(info.loopLength / 1000).toFixed(1)} km (~${mins} min) · Secret: ${mission.text}`
          );
          if (mpSession?.room) {
            rendererHandle?.syncRemotePlayers?.(mpSession.room.players ?? {}, mpSession.uid);
          }
          refreshHud();
        },
        onStationChange: (st) => {
          activeStation = st;
          if (!st) closeModal();
          refreshHud();
        },
        onVehicleState: (vs) => {
          vehicleState = vs;
        },
        onDangerState: (ds) => {
          if (dangerBanner) {
            if (ds.active && !ds.eliminated) {
              dangerBanner.hidden = false;
              dangerBanner.textContent = `⚠ WARNING: ${ds.label}! Return to route in ${ds.secondsLeft}s!`;
            } else {
              dangerBanner.hidden = true;
            }
          }
          if (ds.eliminated) {
            showElimination(ds.reason);
          }
        },
        onDebugStats: wantsDebug
          ? (stats) => {
              debugStats = `${stats.fps} FPS · ${stats.drawCalls} calls · ${stats.triangles} tris`;
              if (debugEl) debugEl.textContent = debugStats;
            }
          : undefined,
        onContextLost: () => {
          use2D = true;
          showToast('WebGL lost — switched to 2D map!');
          mountScene();
        },
      });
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
    for (const r of rolesV2) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = r.id === activeRole ? 'world-role-btn world-role-active' : 'world-role-btn';
      btn.textContent = r.name;
      btn.addEventListener('click', () => {
        activeRole = r.id;
        rendererHandle?.setRole(activeRole);
        playSfx('tap');
        roleRow.querySelectorAll('button').forEach((el, idx) => {
          el.classList.toggle('world-role-active', rolesV2[idx].id === activeRole);
        });
      });
      roleRow.append(btn);
    }

    staminaPill = document.createElement('span');
    staminaPill.className = 'world-stamina-pill';
    roleRow.append(staminaPill);

    const emoteRow = document.createElement('div');
    emoteRow.className = 'world-emote-row';
    for (const c of CHARACTER_CHOICES) {
      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className =
        c.id === activeCharId ? 'world-role-btn world-role-active' : 'world-role-btn';
      cBtn.textContent = c.label;
      cBtn.addEventListener('click', () => {
        activeCharId = c.id;
        rendererHandle?.setCharacter?.(activeCharId);
        playSfx('tap');
        emoteRow.querySelectorAll('[data-char]').forEach((el) => {
          el.classList.toggle('world-role-active', el.getAttribute('data-char') === activeCharId);
        });
      });
      cBtn.setAttribute('data-char', c.id);
      emoteRow.append(cBtn);
    }
    for (const em of QUICK_EMOTES) {
      const eBtn = document.createElement('button');
      eBtn.type = 'button';
      eBtn.className = 'world-emote-btn';
      eBtn.textContent = em;
      eBtn.addEventListener('click', () => {
        playSfx('pin');
        rendererHandle?.showEmote?.(em);
        showToast(`You: ${em}`);
      });
      emoteRow.append(eBtn);
    }

    toastEl = document.createElement('div');
    toastEl.className = 'world-toast';
    toastEl.textContent = toastText;

    dangerBanner = document.createElement('div');
    dangerBanner.className = 'world-danger-banner';
    dangerBanner.hidden = true;

    const mpRow = document.createElement('div');
    mpRow.className = 'world-role-row';
    stagePill = document.createElement('span');
    stagePill.className = 'world-pill';
    stagePill.hidden = true;
    nextStageBtn = document.createElement('button');
    nextStageBtn.type = 'button';
    nextStageBtn.className = 'mute-btn';
    nextStageBtn.hidden = true;
    nextStageBtn.addEventListener('click', () => {
      if (!mpSession?.room) return;
      const nextId = getNextStage(mpSession.room.state?.stage ?? 'planning-room');
      if (nextId) {
        playSfx('success');
        setStage(mpSession.roomCode, nextId).catch(() => {});
      }
    });
    mpRow.append(stagePill, nextStageBtn);
    syncRoomUi();

    debugEl = document.createElement('div');
    debugEl.className = 'world-debug';

    minimap = createMinimap(hub);

    const reticle = document.createElement('div');
    reticle.className = 'world-reticle';
    reticle.setAttribute('aria-hidden', 'true');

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

    sprintBtn = document.createElement('button');
    sprintBtn.type = 'button';
    sprintBtn.className = 'mute-btn world-sprint-btn';
    sprintBtn.textContent = 'Run';
    sprintBtn.addEventListener('click', () => {
      mobileSprint = !mobileSprint;
      sprintBtn.classList.toggle('world-sprint-active', mobileSprint);
      sprintBtn.textContent = mobileSprint ? 'Running' : 'Run';
      syncInput();
    });

    driveBtn = document.createElement('button');
    driveBtn.type = 'button';
    driveBtn.className = 'btn btn-secondary world-drive-btn';
    driveBtn.hidden = true;
    driveBtn.addEventListener('click', tryToggleVehicle);

    const rightBtns = document.createElement('div');
    rightBtns.className = 'world-right-btns';
    rightBtns.append(driveBtn, sprintBtn, actionBtn);

    controlsRow.append(joystick, rightBtns);
    wrap.append(
      topRow,
      mpRow,
      roleRow,
      emoteRow,
      dangerBanner,
      toastEl,
      debugEl,
      reticle,
      minimap.el,
      controlsRow
    );
    return wrap;
  }

  async function start(options = {}) {
    hub = HUB_BY_ID[options.hubId] ?? HUB_BY_ID.darjeeling;
    difficulty = options.difficulty ?? 'normal';
    activeRole = options.roleId ?? 'leader';
    mpSession = options.mpSession ?? null;
    lastSentPos = null;
    lastSentAt = 0;
    rng = createRng(`${hub.id}-${Date.now()}`);
    startEcon = calculateStartingEconomy(hub.baseBudget, difficulty);
    mission =
      missionsData.find((m) => m.role === activeRole) ??
      missionsData[Math.floor(rng.next() * missionsData.length)];

    active = true;
    money = startEcon.dayOneMoney;
    fun = 55;
    friendship = 68;
    objectivesDone = 0;
    claimedSecrets = new Set();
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
    if (mpSession) {
      clearPlayerTransform(mpSession.roomCode, mpSession.uid).catch(() => {});
      mpSession = null;
    }
    active = false;
    closeModal();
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
    if (worldHudRoot?.parentNode) worldHudRoot.parentNode.removeChild(worldHudRoot);
    worldHudRoot = null;
  }

  return { start, stop, syncRoom };
}
