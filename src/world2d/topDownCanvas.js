import { findNearestStation } from '../game/movement.js';
import { stepSimulation } from '../game/simulation.js';

const ROLE_HEX = {
  leader: '#eab308',
  cashier: '#0f766e',
  foodie: '#ea580c',
  'health-guard': '#dc2626',
  negotiator: '#7c3aed',
  'luggage-manager': '#0284c7',
  photographer: '#db2777',
  explorer: '#059669',
  navigator: '#4f46e5',
};

/**
 * 2D top-down HTML5 Canvas fallback reading the EXACT same hub JSON
 * and running the exact same pure stepSimulation reducer.
 * Zero WebGL required!
 * @param {{
 *   container: HTMLElement,
 *   hub: Record<string, any>,
 *   initialRole?: string,
 *   onStationChange?: (station: Record<string, any> | null) => void
 * }} options
 */
export function mountTopDownFallback({ container, hub, initialRole = 'leader', onStationChange }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'world-canvas';
  canvas.setAttribute('aria-label', '2D Darjeeling top-down map');
  container.replaceChildren(canvas);

  const ctx = canvas.getContext('2d');
  const half = hub.halfExtent ?? 36;
  let activeRole = initialRole;
  let rawInput = { dx: 0, dz: 0, sprint: false };
  let activeStationId = null;
  let rafId = 0;
  let lastTime = performance.now();
  let disposed = false;

  let simState = {
    phase: 'day_active',
    difficulty: 'normal',
    clockRemainingMs: 180_000,
    halfExtent: half,
    obstacles: hub.obstacles ?? [],
    players: {
      local: {
        x: hub.spawn?.x ?? 0,
        z: hub.spawn?.z ?? 16,
        yaw: Math.PI,
        stamina: 100,
        speed: 0,
        connected: true,
      },
    },
  };

  function resize() {
    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  resize();
  window.addEventListener('resize', resize);

  function tick(now) {
    if (disposed || !ctx) {
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    simState = stepSimulation(simState, { local: rawInput }, dt);
    const player = simState.players.local;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const scale = Math.min(width, height) / (half * 2 + 8);
    const cx = width / 2;
    const cy = height / 2;

    const toScreenX = (wx) => cx + wx * scale;
    const toScreenY = (wz) => cy + wz * scale;

    ctx.fillStyle = '#d7ebf2';
    ctx.fillRect(0, 0, width, height);

    // Plaza ground
    ctx.fillStyle = '#89b885';
    ctx.fillRect(toScreenX(-half), toScreenY(-half), half * 2 * scale, half * 2 * scale);

    // Mall Road cross paths
    ctx.fillStyle = '#cfc8b8';
    ctx.fillRect(toScreenX(-2.8), toScreenY(-half + 2), 5.6 * scale, (half * 2 - 4) * scale);
    ctx.fillRect(toScreenX(-half + 6), toScreenY(-6.4), (half * 2 - 12) * scale, 4.8 * scale);

    // Obstacles
    for (const obs of hub.obstacles ?? []) {
      ctx.fillStyle = obs.color ?? '#c8b8a6';
      ctx.beginPath();
      ctx.arc(toScreenX(obs.x), toScreenY(obs.z), obs.radius * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stations
    ctx.textAlign = 'center';
    ctx.font = '600 11px system-ui, sans-serif';
    for (const station of hub.stations ?? []) {
      const sx = toScreenX(station.x);
      const sy = toScreenY(station.z);
      ctx.strokeStyle = station.color ?? '#0f6f86';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, (station.radius + 0.4) * scale, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = station.color ?? '#0f6f86';
      ctx.fillRect(sx - 0.9 * scale, sy - 0.9 * scale, 1.8 * scale, 1.8 * scale);

      ctx.fillStyle = '#18232d';
      ctx.fillText(station.label, sx, sy - (station.radius + 0.9) * scale);
    }

    // Local player dot + direction indicator
    const px = toScreenX(player.x);
    const py = toScreenY(player.z);
    ctx.fillStyle = ROLE_HEX[activeRole] ?? '#eab308';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(8, 0.85 * scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18232d';
    ctx.lineWidth = 2;
    ctx.stroke();

    const nearest = findNearestStation(player, hub.stations ?? []);
    const nextId = nearest?.id ?? null;
    if (nextId !== activeStationId) {
      activeStationId = nextId;
      if (onStationChange) {
        onStationChange(nearest);
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  return {
    setInput(input) {
      rawInput = {
        dx: input.dx ?? 0,
        dz: input.dz ?? 0,
        sprint: Boolean(input.sprint),
      };
    },
    setRole(roleId) {
      activeRole = roleId;
    },
    getPlayer() {
      return simState.players.local;
    },
    refillStamina(amount) {
      const current = simState.players.local.stamina;
      simState.players.local = {
        ...simState.players.local,
        stamina: Math.min(100, Math.max(0, current + amount)),
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    },
  };
}
