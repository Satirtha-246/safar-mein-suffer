import * as THREE from 'three';
import { findNearestStation } from '../game/movement.js';
import { stepSimulation } from '../game/simulation.js';
import { createAvatarRig } from './avatarRig.js';
import {
  addBiomeTrees,
  addPrayerFlags,
  buildHeroVehicle,
  createWeatherSystem,
} from './biomeBuilders.js';
import { createThirdPersonCamera } from './cameraRig.js';
import { createManagedRenderer, disposeSceneResources } from './renderer.js';
import { createGroundTexture, createSkyDome, createTextSprite } from './textures.js';

/**
 * Unified lazy-loaded 3D world engine for ALL 6 Indian destination hubs!
 * Supports live remote friends (interpolated), weather, signs, vehicles,
 * and PNG postcard snapshots for the Photographer Trip Album.
 * @param {{
 *   container: HTMLElement,
 *   hub: Record<string, any>,
 *   initialRole?: string,
 *   playerName?: string,
 *   lowQuality?: boolean,
 *   onStationChange?: (station: Record<string, any> | null) => void,
 *   onTransform?: (pos: { x: number, z: number, yaw: number }) => void,
 *   onDebugStats?: (stats: { fps: number, drawCalls: number, triangles: number }) => void,
 *   onContextLost?: () => void
 * }} options
 */
export function mountWorldScene({
  container,
  hub,
  initialRole = 'leader',
  playerName = 'You',
  lowQuality = false,
  onStationChange,
  onTransform,
  onDebugStats,
  onContextLost,
}) {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

  const {
    renderer,
    canvas,
    resize,
    initialSize,
    dispose: disposeRenderer,
  } = createManagedRenderer(container, { lowQuality, onContextLost });

  const scene = new THREE.Scene();
  const fogHex = hub.weather?.fogColor ?? '#d7ebf2';
  scene.background = new THREE.Color(fogHex);
  scene.fog = new THREE.FogExp2(fogHex, lowQuality ? 0.009 : 0.0115);

  scene.add(createSkyDome(hub.weather?.skyTop, hub.weather?.skyBottom));
  const camRig = createThirdPersonCamera(initialSize.aspect);

  const hemiLight = new THREE.HemisphereLight(0xf8fbff, 0x5c6e59, 1.35);
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.5);
  sunLight.position.set(20, 30, 18);
  scene.add(hemiLight, sunLight);

  const half = hub.halfExtent ?? 36;
  const groundTex = createGroundTexture(hub.weather?.groundColor ?? '#7fb07d');
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 2 + 8, half * 2 + 8),
    new THREE.MeshStandardMaterial({ map: groundTex, flatShading: true })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Cross stone / sand pathways
  const roadMat = new THREE.MeshStandardMaterial({
    color: hub.weather?.roadColor ?? '#c9c2b2',
    flatShading: true,
  });
  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(5.6, half * 2 - 4), roadMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.y = 0.016;
  const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 - 12, 4.8), roadMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.set(0, 0.019, -4);
  scene.add(roadNS, roadEW);

  // Mountain / ocean backdrop per biome
  if (hub.biome === 'goa') {
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 80),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, flatShading: true })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.05, -half - 34);
    scene.add(ocean);
  } else {
    const peakColor = hub.biome === 'kashmir' || hub.biome === 'himachal' ? 0xeaf4fc : 0xc8e1ef;
    const peakMat = new THREE.MeshStandardMaterial({ color: peakColor, flatShading: true });
    for (const [px, pz, r, h] of [
      [-36, -64, 24, 30],
      [-8, -72, 28, 40],
      [24, -66, 26, 33],
      [48, -62, 20, 24],
    ]) {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), peakMat);
      peak.position.set(px, h / 2 - 2, pz);
      scene.add(peak);
    }
  }

  addBiomeTrees(scene, hub.weather?.accentTree ?? 'pine', half, lowQuality);
  if (hub.biome === 'darjeeling' || hub.biome === 'himachal' || hub.biome === 'arunachal') {
    addPrayerFlags(scene);
  }

  // Hero vehicle parked near station hub
  const heroVehicle = buildHeroVehicle(hub.weather?.vehicle ?? 'toy-train');
  heroVehicle.position.set(-14, 0, 12.5);
  scene.add(heroVehicle);

  // Landmarks / collision obstacles
  for (const obs of hub.obstacles ?? []) {
    const mat = new THREE.MeshStandardMaterial({
      color: obs.color ?? '#d9cbb8',
      flatShading: true,
    });
    let mesh;
    if (obs.kind === 'tower') {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(obs.radius * 1.6, 8.5, obs.radius * 1.6), mat);
      mesh.position.set(obs.x, 4.25, obs.z);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(obs.radius * 1.5, 2.6, 4),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, flatShading: true })
      );
      roof.position.set(obs.x, 9.8, obs.z);
      roof.rotation.y = Math.PI / 4;
      scene.add(roof);
    } else if (obs.kind === 'arch') {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(obs.radius * 2.2, 6.2, 1.4), mat);
      mesh.position.set(obs.x, 3.1, obs.z);
    } else if (obs.kind === 'planter') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(obs.radius, obs.radius * 1.1, 1.0, 8), mat);
      mesh.position.set(obs.x, 0.5, obs.z);
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(obs.radius * 1.8, 3.6, obs.radius * 1.4), mat);
      mesh.position.set(obs.x, 1.8, obs.z);
    }
    scene.add(mesh);
  }

  // Stations with glowing rings, beacons, and readable sign sprites
  const stationVisuals = [];
  for (const station of hub.stations ?? []) {
    const color = new THREE.Color(station.color ?? '#0f6f86');
    const kiosk = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 2.0, 1.6),
      new THREE.MeshStandardMaterial({ color, flatShading: true })
    );
    kiosk.position.set(station.x, 1.0, station.z);
    scene.add(kiosk);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(station.radius, station.radius + 0.38, 28),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(station.x, 0.04, station.z);
    scene.add(ring);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    beacon.position.set(station.x, 3.0, station.z);
    scene.add(beacon);

    const sign = createTextSprite(station.label, 'rgba(24,35,45,0.84)', '#ffffff');
    sign.position.set(station.x, 4.15, station.z);
    scene.add(sign);

    stationVisuals.push({ ring, beacon, station });
  }

  const weather = createWeatherSystem(scene, hub.weather?.type ?? 'fog', half, lowQuality);
  const avatar = createAvatarRig(initialRole, playerName);
  scene.add(avatar.group);

  /** @type {Map<string, { rig: ReturnType<typeof createAvatarRig>, target: { x: number, z: number, yaw: number }, current: { x: number, z: number, yaw: number, speed: number } }>} */
  const remotes = new Map();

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

  let rawInput = { dx: 0, dz: 0, sprint: false };
  let activeStationId = null;
  let rafId = 0;
  let lastTime = performance.now();
  let lastNetSend = 0;
  let frameCount = 0;
  let fpsTimer = 0;
  let disposed = false;

  let dragX = null;
  function onPointerDown(event) {
    dragX = event.clientX;
  }
  function onPointerMove(event) {
    if (dragX === null) return;
    const delta = event.clientX - dragX;
    dragX = event.clientX;
    camRig.addOrbit(-delta * 0.008);
  }
  function onPointerUp() {
    dragX = null;
  }
  function onResize() {
    camRig.setAspect(resize().aspect);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('resize', onResize);
  camRig.update(simState.players.local, 0.016, true);

  function tick(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    const orbit = camRig.getOrbitYaw();
    const cos = Math.cos(orbit);
    const sin = Math.sin(orbit);
    const worldDx = rawInput.dx * cos + rawInput.dz * sin;
    const worldDz = -rawInput.dx * sin + rawInput.dz * cos;

    simState = stepSimulation(
      simState,
      { local: { dx: worldDx, dz: worldDz, sprint: rawInput.sprint } },
      dt
    );
    const player = simState.players.local;
    avatar.update(player, dt, reducedMotion);
    camRig.update(player, dt, false);

    // Smoothly interpolate remote friends
    for (const remote of remotes.values()) {
      const prevX = remote.current.x;
      const prevZ = remote.current.z;
      remote.current.x += (remote.target.x - remote.current.x) * Math.min(1, dt * 8);
      remote.current.z += (remote.target.z - remote.current.z) * Math.min(1, dt * 8);
      remote.current.yaw = remote.target.yaw;
      remote.current.speed = Math.hypot(remote.current.x - prevX, remote.current.z - prevZ) / dt;
      remote.rig.update(remote.current, dt, reducedMotion);
    }

    const t = now * 0.002;
    for (const vis of stationVisuals) {
      vis.beacon.rotation.y = t;
      vis.beacon.position.y = 3.0 + (reducedMotion ? 0 : Math.sin(t * 2 + vis.station.x) * 0.22);
    }
    weather.update(dt);

    const nearest = findNearestStation(player, hub.stations ?? []);
    const nextId = nearest?.id ?? null;
    if (nextId !== activeStationId) {
      activeStationId = nextId;
      onStationChange?.(nearest);
    }

    if (onTransform && now - lastNetSend > 120) {
      lastNetSend = now;
      onTransform({ x: player.x, z: player.z, yaw: Math.round(player.yaw * 100) / 100 });
    }

    renderer.render(scene, camRig.camera);

    frameCount += 1;
    fpsTimer += dt;
    if (onDebugStats && fpsTimer >= 0.5) {
      onDebugStats({
        fps: Math.round(frameCount / fpsTimer),
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      });
      frameCount = 0;
      fpsTimer = 0;
    }

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  return {
    setInput(input) {
      rawInput = { dx: input.dx ?? 0, dz: input.dz ?? 0, sprint: Boolean(input.sprint) };
    },
    setRole(roleId) {
      avatar.setRole(roleId);
    },
    showEmote(text) {
      avatar.showEmote(text);
    },
    syncRemotePlayers(playersMap = {}, myUid = '') {
      const seen = new Set();
      for (const [uid, info] of Object.entries(playersMap)) {
        if (uid === myUid || info.connected === false || !info.pos) continue;
        seen.add(uid);
        let entry = remotes.get(uid);
        const roleId = Object.keys(info.roles ?? {})[0] ?? 'leader';
        if (!entry) {
          const rig = createAvatarRig(roleId, info.name ?? 'Friend');
          scene.add(rig.group);
          entry = {
            rig,
            target: { x: info.pos.x, z: info.pos.z, yaw: info.pos.yaw ?? 0 },
            current: { x: info.pos.x, z: info.pos.z, yaw: info.pos.yaw ?? 0, speed: 0 },
          };
          remotes.set(uid, entry);
        } else {
          entry.target = { x: info.pos.x, z: info.pos.z, yaw: info.pos.yaw ?? 0 };
          entry.rig.setRole(roleId);
        }
      }
      for (const [uid, entry] of remotes.entries()) {
        if (!seen.has(uid)) {
          scene.remove(entry.rig.group);
          disposeSceneResources(entry.rig.group);
          remotes.delete(uid);
        }
      }
    },
    capturePostcard() {
      renderer.render(scene, camRig.camera);
      try {
        return canvas.toDataURL('image/jpeg', 0.72);
      } catch {
        return null;
      }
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
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      groundTex.dispose();
      disposeSceneResources(scene);
      disposeRenderer();
    },
  };
}
