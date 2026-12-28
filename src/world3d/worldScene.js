import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { findNearestStation } from '../game/movement.js';
import { stepSimulation } from '../game/simulation.js';
import {
  createAtmosphericParticles,
  createContactShadow,
  createVolumetricSunShafts,
} from './atmosphereFx.js';
import { createAvatarRig } from './avatarRig.js';
import { addPrayerFlags } from './biomeBuilders.js';
import { createThirdPersonCamera } from './cameraRig.js';
import {
  buildDetailedLandmark,
  buildDetailedVehicle,
  populateBigEnvironment,
} from './detailedAssets.js';
import {
  createHdriSkyEnvironment,
  createPbrTexturePair,
  createRealisticSkyDome,
} from './pbrTextures.js';
import { createPostFxPipeline } from './postFx.js';
import { createManagedRenderer, disposeSceneResources } from './renderer.js';
import { buildBigTerrainMesh, buildCurvedRoads, getTerrainHeight } from './terrain.js';
import { createTextSprite } from './textures.js';

/**
 * Big realistic 3D world scene featuring:
 * - Seamless periodic procedural noise, normal, roughness & AO maps
 * - Procedural HDRI equirectangular sky + PMREMGenerator environment lighting
 * - Player-following 2048px PCFSoftShadowMap + grounded contact AO shadows
 * - Planar water reflections (Reflector) in Goa, Kerala & Kashmir
 * - Backlit subsurface scattering on foliage & skin
 * - Volumetric sun god rays & warm lamp light cones
 * - Layered weather/mote/footstep particles
 * - Single-pass cinema color grading + speed/turn motion blur
 * - Free Fire / BGMI-style unrestricted 360° horizontal + vertical camera!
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
  scene.fog = new THREE.FogExp2(fogHex, biome === 'goa' ? 0.0038 : 0.0046);

  // Shared sun direction drives HDRI sky, directional shadow light, SSS, and volumetric shafts
  const sunDir = new THREE.Vector3(0.48, 0.56, -0.67).normalize();

  // Procedural HDRI equirectangular sky + PMREM environment IBL (or dome fallback on lowQuality)
  let hdriEnv = null;
  if (!lowQuality) {
    hdriEnv = createHdriSkyEnvironment(renderer, {
      topHex: hub.weather?.skyTop ?? '#3c80ba',
      midHex: biome === 'goa' ? '#f3c68f' : '#9cc8e6',
      horizonHex: hub.weather?.skyBottom ?? '#e9f2f7',
      groundHex: hub.weather?.groundColor ?? '#4f6b4e',
      sunDir,
      sunHex: biome === 'goa' ? '#ffe8ad' : '#fff7dc',
    });
    scene.background = hdriEnv.backgroundTexture;
    scene.environment = hdriEnv.envMap;
    scene.environmentIntensity = 0.85;
  } else {
    scene.add(
      createRealisticSkyDome(
        hub.weather?.skyTop ?? '#4a90c2',
        '#a8cde6',
        hub.weather?.skyBottom ?? '#e9f2f7',
        340
      )
    );
  }

  const camRig = createThirdPersonCamera(initialSize.aspect, (x, z) =>
    getTerrainHeight(x, z, biome)
  );

  // Balanced Hemisphere bounce + high-res soft shadow-casting sun light
  const hemiLight = new THREE.HemisphereLight(
    biome === 'goa' ? 0xfff4e0 : 0xeef6ff,
    0x4d604b,
    lowQuality ? 1.1 : 0.72
  );
  const sunLight = new THREE.DirectionalLight(biome === 'goa' ? 0xffe4b5 : 0xfff3d8, 2.05);
  sunLight.position.copy(sunDir).multiplyScalar(78);
  if (!lowQuality) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.radius = 3.2;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 185;
    const d = 42;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0003;
    sunLight.shadow.normalBias = 0.04;
  }
  scene.add(hemiLight, sunLight, sunLight.target);

  // Seamless periodic procedural PBR textures (albedo + normal + roughness + AO!)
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

  // Real-time planar reflections (Reflector) on water in coastal/lake biomes!
  let waterOverlay = null;
  let waterReflector = null;
  const baseWaterY = biome === 'goa' ? -0.35 : -0.9;
  if (biome === 'goa' || biome === 'kerala' || biome === 'kashmir') {
    const waterGeo = new THREE.PlaneGeometry(340, 180, 12, 8);
    if (!lowQuality) {
      waterReflector = new Reflector(waterGeo, {
        clipBias: 0.003,
        textureWidth: 512,
        textureHeight: 512,
        color: biome === 'goa' ? 0x86c5e5 : biome === 'kerala' ? 0x6ea8a4 : 0x7da8cf,
      });
      waterReflector.rotation.x = -Math.PI / 2;
      waterReflector.position.set(0, baseWaterY, -125);
      scene.add(waterReflector);
    }

    const overlayMat = new THREE.MeshStandardMaterial({
      color: biome === 'goa' ? 0x0ea5e9 : biome === 'kerala' ? 0x168080 : 0x1e5c8a,
      roughness: 0.14,
      metalness: 0.45,
      transparent: true,
      opacity: lowQuality ? 0.9 : 0.44,
    });
    waterOverlay = new THREE.Mesh(new THREE.PlaneGeometry(340, 180, 16, 8), overlayMat);
    waterOverlay.rotation.x = -Math.PI / 2;
    waterOverlay.position.set(0, baseWaterY + 0.05, -125);
    scene.add(waterOverlay);
  }

  // Surrounding forests (with backlit SSS), boulders, and warm road lamps (with volumetric cones)
  populateBigEnvironment(scene, biome, hub.weather?.accentTree ?? 'pine', lowQuality, sunDir);
  if (biome === 'darjeeling' || biome === 'himachal' || biome === 'arunachal') {
    addPrayerFlags(scene);
  }

  // Volumetric sun god-ray shafts fanning softly across the valley
  const sunShafts = createVolumetricSunShafts(
    sunDir,
    biome === 'goa' ? 0xffdfb0 : 0xfff0c4,
    lowQuality
  );
  scene.add(sunShafts.group);

  // Detailed hero vehicle parked near station hub (grounded + contact shadow)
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

  // Interactive role stations with kiosks, contact AO shadows, glowing rings & signs
  const stationVisuals = [];
  for (const station of hub.stations ?? []) {
    const sy = getTerrainHeight(station.x, station.z, biome);
    const color = new THREE.Color(station.color ?? '#0f6f86');

    const kiosk = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.3, 0.35, 16),
      new THREE.MeshStandardMaterial({
        map: roadPbr.map,
        normalMap: roadPbr.normalMap,
        roughnessMap: roadPbr.roughnessMap,
        aoMap: roadPbr.aoMap,
        roughness: 0.9,
      })
    );
    base.position.y = 0.175;
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.92, 1.85, 16),
      new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.16 })
    );
    stand.position.y = 1.25;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.55, 0.95, 16),
      new THREE.MeshStandardMaterial({
        map: roofPbr.map,
        normalMap: roofPbr.normalMap,
        roughnessMap: roofPbr.roughnessMap,
        roughness: 0.72,
      })
    );
    canopy.position.y = 2.65;
    kiosk.add(base, stand, canopy, createContactShadow(1.85, 0.56));
    kiosk.position.set(station.x, sy, station.z);
    kiosk.traverse((c) => {
      if (c.isMesh && c.renderOrder !== 1) {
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
        emissiveIntensity: 0.65,
        roughness: 0.18,
      })
    );
    beacon.position.set(station.x, sy + 3.7, station.z);
    scene.add(beacon);

    const sign = createTextSprite(station.label, 'rgba(20,30,40,0.88)', '#ffffff');
    sign.position.set(station.x, sy + 4.9, station.z);
    scene.add(sign);

    stationVisuals.push({ ring, beacon, station, baseY: sy + 3.7 });
  }

  // Multi-layer particles: biome weather + golden floating motes + footstep dust puffs
  const particles = createAtmosphericParticles(scene, hub.weather?.type ?? 'fog', 56, lowQuality);
  const avatar = createAvatarRig(initialRole, playerName);
  scene.add(avatar.group);

  // Unified post-processing: cinema color grading + speed/turn motion blur + ACES OutputPass
  const postFx = createPostFxPipeline(renderer, scene, camRig.camera, biome, lowQuality);
  postFx.resize(initialSize.width, initialSize.height, renderer.getPixelRatio());

  const remotes = new Map();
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

  // Multi-touch safe Free Fire / BGMI 360° look controls (supports simultaneous joystick + look!)
  let lookPointerId = null;
  let lastLookX = 0;
  let lastLookY = 0;

  function onPointerDown(event) {
    if (lookPointerId !== null) return;
    lookPointerId = event.pointerId;
    lastLookX = event.clientX;
    lastLookY = event.clientY;
    canvas.setPointerCapture?.(event.pointerId);
    canvas.classList.add('world-canvas-dragging');
  }
  function onPointerMove(event) {
    if (event.pointerId !== lookPointerId) return;
    const dx = event.clientX - lastLookX;
    const dy = event.clientY - lastLookY;
    lastLookX = event.clientX;
    lastLookY = event.clientY;
    const sensitivity = event.pointerType === 'touch' ? 0.0085 : 0.0068;
    // Unrestricted 360° horizontal yaw + smooth vertical pitch!
    camRig.addOrbit(-dx * sensitivity, dy * sensitivity * 0.72);
  }
  function onPointerUp(event) {
    if (event.pointerId !== lookPointerId) return;
    lookPointerId = null;
    canvas.classList.remove('world-canvas-dragging');
  }
  function onWheel(event) {
    event.preventDefault();
    camRig.addZoom(event.deltaY * 0.006);
  }
  function onResize() {
    const next = resize();
    camRig.setAspect(next.aspect);
    postFx.resize(next.width, next.height, renderer.getPixelRatio());
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', onResize);

  const startY = getTerrainHeight(simState.players.local.x, simState.players.local.z, biome);
  camRig.update({ ...simState.players.local, y: startY }, 0.016, true);

  function tick(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    const timeSec = now * 0.001;
    lastTime = now;

    // Camera-relative movement: W/Up always pushes straight where your 360° camera aims!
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

    // Keep soft shadow frustum centered on player for crisp shadows across the entire 108 m map
    if (!lowQuality) {
      sunLight.position.set(player.x + sunDir.x * 78, py + sunDir.y * 78, player.z + sunDir.z * 78);
      sunLight.target.position.set(player.x, py, player.z);
    }

    // Subtle animated water shimmer
    if (waterOverlay && !reducedMotion) {
      waterOverlay.position.y = baseWaterY + 0.05 + Math.sin(timeSec * 1.8) * 0.06;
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

    const t = timeSec * 2;
    for (const vis of stationVisuals) {
      vis.beacon.rotation.y = t;
      vis.beacon.position.y =
        vis.baseY + (reducedMotion ? 0 : Math.sin(t * 2 + vis.station.x) * 0.25);
    }
    sunShafts.update(timeSec);
    particles.update(dt, timeSec, reducedMotion ? null : groundedPlayer);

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

    // Render with cinema color grading + speed/turn motion blur
    const speedNorm = reducedMotion ? 0 : Math.min(1.5, (player.speed ?? 0) / 8.5);
    const turnVel = reducedMotion ? { vx: 0, vy: 0 } : camRig.consumeTurnVelocity(dt);
    postFx.render(dt, speedNorm, turnVel.vx, turnVel.vy);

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
      postFx.render(0.016, 0, 0, 0);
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
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      postFx.dispose();
      waterReflector?.dispose?.();
      hdriEnv?.dispose?.();
      for (const pbr of [terrainPbr, roadPbr, roofPbr, woodPbr]) {
        pbr.map.dispose();
        pbr.normalMap.dispose();
        pbr.roughnessMap.dispose();
        pbr.aoMap.dispose();
      }
      disposeSceneResources(scene);
      disposeRenderer();
    },
  };
}
