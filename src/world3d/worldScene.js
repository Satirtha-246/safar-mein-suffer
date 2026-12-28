import * as THREE from 'three';
import { findNearestStation } from '../game/movement.js';
import { stepSimulation } from '../game/simulation.js';
import { createAvatarRig } from './avatarRig.js';
import { addPrayerFlags, createWeatherSystem } from './biomeBuilders.js';
import { createThirdPersonCamera } from './cameraRig.js';
import {
  buildDetailedLandmark,
  buildDetailedVehicle,
  populateBigEnvironment,
} from './detailedAssets.js';
import { createPbrTexturePair, createRealisticSkyDome } from './pbrTextures.js';
import { createManagedRenderer, disposeSceneResources } from './renderer.js';
import { buildBigTerrainMesh, buildCurvedRoads, getTerrainHeight } from './terrain.js';
import { createTextSprite } from './textures.js';

/**
 * Big, realistic-styled 3D world scene (340x340 m rolling terrain, smooth PBR textures,
 * soft shadows, detailed multi-part vehicles & buildings, reflective water, weather FX).
 * Zero giant downloads — ready to drop in external .glb models via gltfLoader.js!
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
  const biome = hub.biome ?? 'darjeeling';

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
  scene.fog = new THREE.FogExp2(fogHex, biome === 'goa' ? 0.0042 : 0.0052);

  // Smooth sunlit sky gradient dome + glowing sun disc
  scene.add(
    createRealisticSkyDome(
      hub.weather?.skyTop ?? '#4a90c2',
      '#a8cde6',
      hub.weather?.skyBottom ?? '#e9f2f7',
      320
    )
  );
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(14, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false })
  );
  sunDisc.position.set(110, 125, -180);
  scene.add(sunDisc);

  const camRig = createThirdPersonCamera(initialSize.aspect);

  // Balanced Hemisphere + Shadow-Casting Sun DirectionalLight
  const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x566852, 1.15);
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
  sunLight.position.set(42, 64, 34);
  if (!lowQuality) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 180;
    const d = 55;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
  }
  scene.add(hemiLight, sunLight);

  // Smooth procedural PBR textures (256px seamless fBm + bump!)
  const terrainPbr = createPbrTexturePair(
    hub.weather?.groundColor ?? '#74a870',
    biome === 'goa' ? '#d4b47c' : biome === 'kashmir' ? '#b8cde0' : '#4a754c',
    'terrain',
    22
  );
  const roadPbr = createPbrTexturePair(hub.weather?.roadColor ?? '#8f8a80', '#5e5a54', 'stone', 2);
  const roofPbr = createPbrTexturePair(
    biome === 'kashmir' || biome === 'arunachal' ? '#8f2e24' : '#9c4a35',
    '#5e271b',
    'roof',
    3
  );
  const woodPbr = createPbrTexturePair('#8c6239', '#5a3d22', 'wood', 2);

  // HUGE 340x340 m rolling terrain + curved stone roads
  scene.add(buildBigTerrainMesh(biome, terrainPbr));
  for (const road of buildCurvedRoads(biome, roadPbr)) {
    scene.add(road);
  }

  // Animated reflective water plane for coastal/lake biomes!
  let waterMesh = null;
  if (biome === 'goa' || biome === 'kerala' || biome === 'kashmir') {
    const waterMat = new THREE.MeshStandardMaterial({
      color: biome === 'goa' ? 0x0ea5e9 : biome === 'kerala' ? 0x168080 : 0x1e5c8a,
      roughness: 0.14,
      metalness: 0.58,
      transparent: true,
      opacity: 0.88,
    });
    waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 180, 16, 8), waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, biome === 'goa' ? -0.35 : -0.9, -125);
    scene.add(waterMesh);
  }

  // Big surrounding forests, boulders, and road lamps
  populateBigEnvironment(scene, biome, hub.weather?.accentTree ?? 'pine', lowQuality);
  if (biome === 'darjeeling' || biome === 'himachal' || biome === 'arunachal') {
    addPrayerFlags(scene);
  }

  // Detailed hero vehicle parked near station hub (grounded to terrain!)
  const vehicle = buildDetailedVehicle(hub.weather?.vehicle ?? 'toy-train');
  const vx = -14;
  const vz = 12.5;
  vehicle.position.set(vx, getTerrainHeight(vx, vz, biome), vz);
  scene.add(vehicle);

  // Detailed multi-part landmarks grounded on exact terrain height
  for (const obs of hub.obstacles ?? []) {
    const landmark = buildDetailedLandmark(obs, roofPbr, woodPbr);
    landmark.position.set(obs.x, getTerrainHeight(obs.x, obs.z, biome), obs.z);
    scene.add(landmark);
  }

  // Interactive role stations with crisp pillars, glowing rings & clear signs
  const stationVisuals = [];
  for (const station of hub.stations ?? []) {
    const sy = getTerrainHeight(station.x, station.z, biome);
    const color = new THREE.Color(station.color ?? '#0f6f86');

    const kiosk = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.3, 0.35, 16),
      new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85 })
    );
    base.position.y = 0.175;
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.92, 1.85, 16),
      new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.12 })
    );
    stand.position.y = 1.25;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.55, 0.95, 16),
      new THREE.MeshStandardMaterial({ map: roofPbr.map, roughness: 0.6 })
    );
    canopy.position.y = 2.65;
    kiosk.add(base, stand, canopy);
    kiosk.position.set(station.x, sy, station.z);
    kiosk.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    scene.add(kiosk);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(station.radius, station.radius + 0.4, 36),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(station.x, sy + 0.08, station.z);
    scene.add(ring);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      })
    );
    beacon.position.set(station.x, sy + 3.7, station.z);
    scene.add(beacon);

    const sign = createTextSprite(station.label, 'rgba(20,30,40,0.88)', '#ffffff');
    sign.position.set(station.x, sy + 4.9, station.z);
    scene.add(sign);

    stationVisuals.push({ ring, beacon, station, baseY: sy + 3.7 });
  }

  const weather = createWeatherSystem(scene, hub.weather?.type ?? 'fog', 56, lowQuality);
  const avatar = createAvatarRig(initialRole, playerName);
  scene.add(avatar.group);

  const remotes = new Map();
  // Walkable playable radius expanded to 108x108 m (halfExtent 54)!
  const playableHalf = 54;

  let simState = {
    phase: 'day_active',
    difficulty: 'normal',
    clockRemainingMs: 180_000,
    halfExtent: playableHalf,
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

  const startY = getTerrainHeight(simState.players.local.x, simState.players.local.z, biome);
  camRig.update({ ...simState.players.local, y: startY }, 0.016, true);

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
    const py = getTerrainHeight(player.x, player.z, biome);
    const groundedPlayer = { ...player, y: py };

    avatar.update(groundedPlayer, dt, reducedMotion);
    camRig.update(groundedPlayer, dt, false);

    // Subtle animated water shimmer
    if (waterMesh && !reducedMotion) {
      waterMesh.position.y = (biome === 'goa' ? -0.35 : -0.9) + Math.sin(now * 0.0018) * 0.08;
    }

    for (const remote of remotes.values()) {
      const prevX = remote.current.x;
      const prevZ = remote.current.z;
      remote.current.x += (remote.target.x - remote.current.x) * Math.min(1, dt * 8);
      remote.current.z += (remote.target.z - remote.current.z) * Math.min(1, dt * 8);
      remote.current.y = getTerrainHeight(remote.current.x, remote.current.z, biome);
      remote.current.yaw = remote.target.yaw;
      remote.current.speed = Math.hypot(remote.current.x - prevX, remote.current.z - prevZ) / dt;
      remote.rig.update(remote.current, dt, reducedMotion);
    }

    const t = now * 0.002;
    for (const vis of stationVisuals) {
      vis.beacon.rotation.y = t;
      vis.beacon.position.y =
        vis.baseY + (reducedMotion ? 0 : Math.sin(t * 2 + vis.station.x) * 0.25);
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
            current: { x: info.pos.x, z: info.pos.z, y: 0, yaw: info.pos.yaw ?? 0, speed: 0 },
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
        return canvas.toDataURL('image/jpeg', 0.8);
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
      terrainPbr.map.dispose();
      terrainPbr.bumpMap.dispose();
      roadPbr.map.dispose();
      roadPbr.bumpMap.dispose();
      roofPbr.map.dispose();
      roofPbr.bumpMap.dispose();
      woodPbr.map.dispose();
      woodPbr.bumpMap.dispose();
      disposeSceneResources(scene);
      disposeRenderer();
    },
  };
}
