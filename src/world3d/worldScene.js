import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { MOVEMENT_CONFIG } from '../game/constants.js';
import { findNearestStation, stepPlayerMovement } from '../game/movement.js';
import { disposeZoneAssetBundle, loadHdriSky, loadPbrPack } from './assetManager.js';
import { createAtmosphericParticles, createVolumetricSunShafts } from './atmosphereFx.js';
import { createGlbCharacterRig, ROLE_DEFAULT_CHARACTER } from './characterLoader.js';
import { createThirdPersonCamera } from './cameraRig.js';
import { createRealisticSkyDome } from './pbrTextures.js';
import { createPostFxPipeline } from './postFx.js';
import { createManagedRenderer, disposeSceneResources } from './renderer.js';
import { checkRestrictedArea, RESTRICTED_COUNTDOWN_SEC } from './restrictedZones.js';
import { stepVehiclePhysics } from './vehicles.js';
import { buildOpenWorldZone } from './zones/zoneBuilder.js';
import { getZoneConfig, OPEN_WORLD_HALF_EXTENT } from './zones/zoneConfig.js';

/**
 * Full 6-place, 10-minute-per-zone realistic 3D open-world scene powered by:
 * - Real Poly Haven CC0 HDRI skies (PMREM IBL) & seamless 1K PBR textures
 * - Real Draco + WebP compressed Poly Haven GLB rocks, grass, ferns, shrubs, lamps & props
 * - Chunked 1,200 x 1,200 m heightmap terrain + ~3.2 km winding scenic loop road
 * - Fast spatial-hash collision grid (O(1) against hundreds of trees/rocks/buildings)
 * - North & South transition gates streaming cleanly between all 6 destinations
 * - Planar Reflector water (Goa, Kerala, Kashmir), SSS, volumetric rays, particles,
 *   cinema color grading, speed/turn motion blur & Free Fire/BGMI 360° camera!
 * @param {{
 *   container: HTMLElement,
 *   hub: Record<string, any>,
 *   initialRole?: string,
 *   playerName?: string,
 *   lowQuality?: boolean,
 *   onProgress?: (msg: string) => void,
 *   onZoneLoaded?: (info: { zoneName: string, loopLength: number, halfExtent: number, stations: any[], roadPts: any[], connectorPts: any[] }) => void,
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
  onProgress,
  onZoneLoaded,
  onStationChange,
  onVehicleState,
  onDangerState,
  onTransform,
  onDebugStats,
  onContextLost,
}) {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  const cfg = getZoneConfig(hub.biome ?? hub.id);
  const biome = cfg.id;

  const {
    renderer,
    canvas,
    resize,
    initialSize,
    dispose: disposeRenderer,
  } = createManagedRenderer(container, { lowQuality, onContextLost });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(cfg.fogColor);
  scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

  const sunDir = new THREE.Vector3(...cfg.sunDir).normalize();

  // Balanced Hemisphere bounce + player-following 2048px soft-shadow sun light
  const hemiLight = new THREE.HemisphereLight(
    new THREE.Color(cfg.hemiSky),
    new THREE.Color(cfg.hemiGround),
    lowQuality ? 1.15 : 0.72
  );
  const sunLight = new THREE.DirectionalLight(new THREE.Color(cfg.sunColor), cfg.sunIntensity);
  sunLight.position.copy(sunDir).multiplyScalar(86);
  if (!lowQuality) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.radius = 3.2;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 220;
    const d = 52;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0003;
    sunLight.shadow.normalBias = 0.045;
  }
  scene.add(hemiLight, sunLight, sunLight.target);

  // Fallback sky dome visible immediately while real HDRI streams in
  const fallbackSky = createRealisticSkyDome(cfg.hemiSky, '#b7d5ea', cfg.fogColor, 1200);
  scene.add(fallbackSky);

  let activeHeightFn = () => 0;
  const camRig = createThirdPersonCamera(initialSize.aspect, (x, z) => activeHeightFn(x, z));

  // Volumetric sun god-ray shafts & atmospheric particles
  const sunShafts = createVolumetricSunShafts(
    sunDir,
    biome === 'goa' ? 0xffdfb0 : 0xfff0c4,
    lowQuality
  );
  scene.add(sunShafts.group);

  const particles = createAtmosphericParticles(scene, cfg.weatherType, 96, lowQuality);
  const avatar = createGlbCharacterRig(
    initialRole,
    playerName,
    ROLE_DEFAULT_CHARACTER[initialRole] ?? 'boy_1'
  );
  scene.add(avatar.group);

  const postFx = createPostFxPipeline(renderer, scene, camRig.camera, biome, lowQuality);
  postFx.resize(initialSize.width, initialSize.height, renderer.getPixelRatio());

  const remotes = new Map();
  let zone = null;
  let assetBundle = { hdri: null, pbrPacks: [] };
  let waterReflector = null;
  let waterOverlay = null;
  let disposed = false;

  let player = {
    x: 0,
    z: 20,
    yaw: Math.PI,
    stamina: 100,
    speed: 0,
    y: 0,
    vy: 0,
  };

  let activeVehicle = null;
  let dangerTimer = RESTRICTED_COUNTDOWN_SEC;
  let eliminated = false;
  let activeDanger = null;
  let lastDangerPush = '';

  let rawInput = { dx: 0, dz: 0, sprint: false };
  let activeStationId = null;
  let rafId = 0;
  let lastTime = performance.now();
  let lastNetSend = 0;
  let frameCount = 0;
  let fpsTimer = 0;

  // Multi-touch safe Free Fire / BGMI 360° look controls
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
    camRig.addOrbit(-dx * sensitivity, dy * sensitivity * 0.72);
  }
  function onPointerUp(event) {
    if (event.pointerId !== lookPointerId) return;
    lookPointerId = null;
    canvas.classList.remove('world-canvas-dragging');
  }
  function onWheel(event) {
    event.preventDefault();
    camRig.addZoom(event.deltaY * 0.008);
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

  // Stream real Poly Haven HDRI, PBR texture packs, and compressed GLB props asynchronously
  (async () => {
    try {
      onProgress?.(`Loading ${cfg.name} HDRI sky & PBR materials...`);
      const [hdri, terrainPbr, roadPbr, roofPbr, woodPbr] = await Promise.all([
        loadHdriSky(renderer, cfg.hdri, {
          topHex: hub.weather?.skyTop ?? '#4a90c2',
          midHex: biome === 'goa' ? '#f3c68f' : '#9cc8e6',
          horizonHex: cfg.fogColor,
          groundHex: cfg.hemiGround,
          sunDir,
          sunHex: cfg.sunColor,
        }),
        loadPbrPack(
          cfg.textures.terrain,
          hub.weather?.groundColor ?? '#74a870',
          '#4a754c',
          'terrain',
          1
        ),
        loadPbrPack(cfg.textures.road, hub.weather?.roadColor ?? '#8f8a80', '#5e5a54', 'stone', 1),
        loadPbrPack(cfg.textures.roof, '#9c4a35', '#5e271b', 'roof', 2),
        loadPbrPack('forrest_ground_01', '#7d5634', '#4e341d', 'wood', 1),
      ]);

      if (disposed) {
        disposeZoneAssetBundle({ hdri, pbrPacks: [terrainPbr, roadPbr, roofPbr, woodPbr] });
        return;
      }

      assetBundle = { hdri, pbrPacks: [terrainPbr, roadPbr, roofPbr, woodPbr] };
      scene.remove(fallbackSky);
      scene.background = hdri.backgroundTexture;
      scene.environment = hdri.envMap;
      scene.environmentIntensity = hdri.isRealHdr ? 0.78 : 0.85;

      // Build the full 1,200 x 1,200 m zone + ~3.2 km loop road + scanned instanced props
      zone = await buildOpenWorldZone({
        zoneId: biome,
        hub,
        terrainPbr,
        roadPbr,
        roofPbr,
        woodPbr,
        sunDir,
        lowQuality,
        onProgress,
      });

      if (disposed) {
        disposeSceneResources(zone.group);
        return;
      }

      activeHeightFn = zone.getHeight;
      scene.add(zone.group);

      // Real-time planar water reflection for Goa ocean, Kerala backwaters & Kashmir Dal Lake!
      if (cfg.water) {
        const wGeo = new THREE.PlaneGeometry(1240, 620, 8, 4);
        if (!lowQuality) {
          waterReflector = new Reflector(wGeo, {
            clipBias: 0.004,
            textureWidth: 512,
            textureHeight: 512,
            color: cfg.water.reflectColor,
          });
          waterReflector.rotation.x = -Math.PI / 2;
          waterReflector.position.set(0, cfg.water.y, -340);
          scene.add(waterReflector);
        }
        const overlayMat = new THREE.MeshStandardMaterial({
          color: cfg.water.color,
          roughness: 0.14,
          metalness: 0.45,
          transparent: true,
          opacity: lowQuality ? 0.9 : 0.42,
        });
        waterOverlay = new THREE.Mesh(new THREE.PlaneGeometry(1240, 620, 12, 6), overlayMat);
        waterOverlay.rotation.x = -Math.PI / 2;
        waterOverlay.position.set(0, cfg.water.y + 0.08, -340);
        scene.add(waterOverlay);
      }

      // Snap player cleanly onto zone spawn (e.g. Ghum Station in Darjeeling!)
      if (zone.spawn) {
        player.x = zone.spawn.x;
        player.z = zone.spawn.z;
        player.yaw = zone.spawn.yaw ?? Math.PI;
      }
      player.y = Math.max(activeHeightFn(player.x, player.z), 0);
      player.vy = 0;
      camRig.update(player, 0.016, true);

      onZoneLoaded?.({
        zoneName: cfg.name,
        loopLength: zone.loopLength,
        halfExtent: OPEN_WORLD_HALF_EXTENT,
        stations: zone.stations,
        roadPts: zone.curves.loop.getPoints(90).map((p) => ({ x: p.x, z: p.z })),
        connectorPts: zone.curves.connector.getPoints(30).map((p) => ({ x: p.x, z: p.z })),
      });
    } catch {
      onProgress?.(`Loaded ${cfg.name} with procedural fallback.`);
    }
  })();

  function tick(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    const timeSec = now * 0.001;
    lastTime = now;

    if (!eliminated) {
      if (activeVehicle && zone?.colliderGrid) {
        // DRIVING MODE: steering, accel, brake, hill-climb torque, wheel spin & slope pitch!
        const throttle = -rawInput.dz;
        const steer = -rawInput.dx;
        const nextV = stepVehiclePhysics(
          activeVehicle.state,
          { throttle, steer, brake: rawInput.sprint && Math.abs(throttle) < 0.05 },
          activeVehicle.spec,
          dt,
          activeHeightFn,
          (vx, vz, r) => zone.colliderGrid.resolve(vx, vz, r)
        );
        activeVehicle.state = nextV;
        activeVehicle.mesh.position.set(nextV.x, nextV.y, nextV.z);
        activeVehicle.mesh.rotation.order = 'YXZ';
        activeVehicle.mesh.rotation.y = nextV.yaw;
        activeVehicle.mesh.rotation.x = -nextV.pitch * 0.65;
        for (const w of activeVehicle.wheels) {
          w.rotation.x += nextV.speed * dt * 2.1;
        }
        player = {
          ...player,
          x: nextV.x,
          y: nextV.y,
          z: nextV.z,
          yaw: nextV.yaw,
          speed: Math.abs(nextV.speed),
        };
      } else {
        // ON-FOOT MODE: camera-relative movement + slope-angle limit + gravity + O(1) collision!
        const orbit = camRig.getOrbitYaw();
        const cos = Math.cos(orbit);
        const sin = Math.sin(orbit);
        const worldDx = rawInput.dx * cos + rawInput.dz * sin;
        const worldDz = -rawInput.dx * sin + rawInput.dz * cos;

        const nextMove = stepPlayerMovement(
          player,
          { dx: worldDx, dz: worldDz, sprint: rawInput.sprint },
          dt,
          { halfExtent: OPEN_WORLD_HALF_EXTENT, obstacles: [] }
        );

        let rx = nextMove.x;
        let rz = nextMove.z;
        if (zone?.colliderGrid) {
          const resolved = zone.colliderGrid.resolve(rx, rz, MOVEMENT_CONFIG.playerRadius);
          rx = resolved.x;
          rz = resolved.z;
        }

        // Slope-angle climb limiter: prevent walking straight up vertical cliffs (> ~38 deg)!
        const curH = activeHeightFn(player.x, player.z);
        const nxtH = activeHeightFn(rx, rz);
        const horizDist = Math.hypot(rx - player.x, rz - player.z);
        if (horizDist > 0.001 && (nxtH - curH) / horizDist > 0.78) {
          rx = player.x;
          rz = player.z;
        }

        const groundY = activeHeightFn(rx, rz);
        const minGround = cfg.water ? cfg.water.y + 0.15 : -50;
        if (groundY < minGround) {
          rx = player.x;
          rz = player.z;
        }

        // True gravity grounding so stepping downhill glides smoothly without floating
        const targetY = Math.max(activeHeightFn(rx, rz), minGround);
        let ny = player.y ?? targetY;
        let nvy = player.vy ?? 0;
        if (ny > targetY + 0.08) {
          nvy -= 24 * dt;
          ny += nvy * dt;
          if (ny <= targetY) {
            ny = targetY;
            nvy = 0;
          }
        } else {
          ny = targetY;
          nvy = 0;
        }

        player = {
          ...nextMove,
          x: rx,
          z: rz,
          y: ny,
          vy: nvy,
        };
      }

      // Restricted & Unwanted Area Elimination check!
      if (zone?.restrictedZones) {
        const hit = checkRestrictedArea(player, zone.restrictedZones);
        if (hit) {
          activeDanger = hit;
          dangerTimer = Math.max(0, dangerTimer - dt);
          if (dangerTimer <= 0 || hit.id === 'deep-cliff') {
            eliminated = true;
          }
        } else {
          activeDanger = null;
          dangerTimer = RESTRICTED_COUNTDOWN_SEC;
        }
        const pushKey = `${Boolean(activeDanger)}:${Math.ceil(dangerTimer)}:${eliminated}:${activeDanger?.id ?? ''}`;
        if (pushKey !== lastDangerPush) {
          lastDangerPush = pushKey;
          onDangerState?.({
            active: Boolean(activeDanger),
            label: activeDanger?.label ?? '',
            reason: activeDanger?.reason ?? '',
            secondsLeft: Math.ceil(dangerTimer),
            eliminated,
          });
        }
      }
    }

    // Update nearby / active vehicle prompt state
    if (zone?.vehicles && onVehicleState) {
      let nearestVeh = null;
      let bestDist = 5.0;
      for (const v of zone.vehicles) {
        const d = Math.hypot(player.x - v.state.x, player.z - v.state.z);
        if (d < bestDist) {
          bestDist = d;
          nearestVeh = v;
        }
      }
      onVehicleState({
        driving: Boolean(activeVehicle),
        vehicleName: activeVehicle?.spec.name ?? nearestVeh?.spec.name ?? null,
        speedKmh: activeVehicle ? Math.round(Math.abs(activeVehicle.state.speed) * 3.6) : 0,
        canEnter: Boolean(!activeVehicle && nearestVeh),
        needsRent: Boolean(!activeVehicle && nearestVeh && !nearestVeh.state.owned),
        rentCost: nearestVeh?.spec.rentalCost ?? 0,
      });
    }

    avatar.setVisible(!activeVehicle);
    avatar.update(player, dt, reducedMotion);
    camRig.update(player, dt, false);
    zone?.waterfallFx?.update?.(dt, timeSec);

    // Keep player-following crisp shadow frustum centered around player across 1.2 km world
    if (!lowQuality) {
      sunLight.position.set(
        player.x + sunDir.x * 86,
        player.y + sunDir.y * 86,
        player.z + sunDir.z * 86
      );
      sunLight.target.position.set(player.x, player.y, player.z);
    }

    // Keep volumetric shafts & ambient weather centered loosely around player so the whole 1.2 km world feels alive
    sunShafts.group.position.set(player.x, player.y, player.z);
    sunShafts.update(timeSec);
    particles.update(dt, timeSec, reducedMotion ? null : player);

    if (waterOverlay && cfg.water && !reducedMotion) {
      waterOverlay.position.y = cfg.water.y + 0.08 + Math.sin(timeSec * 1.6) * 0.08;
    }

    for (const remote of remotes.values()) {
      const prevX = remote.current.x;
      const prevZ = remote.current.z;
      remote.current.x += (remote.target.x - remote.current.x) * Math.min(1, dt * 8);
      remote.current.z += (remote.target.z - remote.current.z) * Math.min(1, dt * 8);
      remote.current.y = activeHeightFn(remote.current.x, remote.current.z);
      remote.current.yaw = remote.target.yaw;
      remote.current.speed = Math.hypot(remote.current.x - prevX, remote.current.z - prevZ) / dt;
      remote.rig.update(remote.current, dt, reducedMotion);
    }

    if (zone) {
      const t = timeSec * 2;
      for (const vis of zone.stationVisuals) {
        vis.beacon.rotation.y = t;
        vis.beacon.position.y =
          vis.baseY + (reducedMotion ? 0 : Math.sin(t * 2 + vis.station.x) * 0.25);
      }

      const nearest = findNearestStation(
        player,
        zone.stations,
        MOVEMENT_CONFIG.interactRadius + 1.2
      );
      const nextId = nearest?.id ?? null;
      if (nextId !== activeStationId) {
        activeStationId = nextId;
        onStationChange?.(nearest);
      }
    }

    if (onTransform && now - lastNetSend > 120) {
      lastNetSend = now;
      onTransform({ x: player.x, z: player.z, yaw: Math.round(player.yaw * 100) / 100 });
    }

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
    setCharacter(charId) {
      avatar.setCharacter(charId);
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
          const rig = createGlbCharacterRig(
            roleId,
            info.name ?? 'Friend',
            ROLE_DEFAULT_CHARACTER[roleId] ?? 'boy_2'
          );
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
      return player;
    },
    getGuidance() {
      if (!zone) return null;
      let best = null;
      let bestDist = Infinity;
      for (const st of zone.stations) {
        if (st.role === 'travel') continue;
        const d = Math.hypot(player.x - st.x, player.z - st.z);
        if (d > 4 && d < bestDist) {
          bestDist = d;
          best = { label: st.label, dist: Math.round(d) };
        }
      }
      return best;
    },
    refillStamina(amount) {
      player = {
        ...player,
        stamina: Math.min(100, Math.max(0, (player.stamina ?? 100) + amount)),
      };
    },
    toggleVehicle(payRentFn) {
      if (activeVehicle) {
        // Exit smoothly right beside the door
        const ex = activeVehicle.state.x + Math.cos(activeVehicle.state.yaw) * 2.8;
        const ez = activeVehicle.state.z - Math.sin(activeVehicle.state.yaw) * 2.8;
        activeVehicle.state.speed = 0;
        activeVehicle = null;
        player = { ...player, x: ex, z: ez, y: activeHeightFn(ex, ez), vy: 0, speed: 0 };
        avatar.setVisible(true);
        return { entered: false };
      }
      if (!zone?.vehicles) return { entered: false };
      let best = null;
      let bestDist = 5.5;
      for (const v of zone.vehicles) {
        const d = Math.hypot(player.x - v.state.x, player.z - v.state.z);
        if (d < bestDist) {
          bestDist = d;
          best = v;
        }
      }
      if (!best) return { entered: false };
      if (!best.state.owned) {
        if (!payRentFn || !payRentFn(best.spec.rentalCost, best.spec.name)) {
          return { entered: false, denied: true, cost: best.spec.rentalCost, name: best.spec.name };
        }
        best.state.owned = true;
      }
      activeVehicle = best;
      avatar.setVisible(false);
      return { entered: true, name: best.spec.name };
    },
    respawn() {
      eliminated = false;
      activeDanger = null;
      dangerTimer = RESTRICTED_COUNTDOWN_SEC;
      lastDangerPush = '';
      activeVehicle = null;
      avatar.setVisible(true);
      const sx = zone?.spawn?.x ?? 0;
      const sz = zone?.spawn?.z ?? 20;
      player = {
        ...player,
        x: sx,
        z: sz,
        y: activeHeightFn(sx, sz),
        vy: 0,
        yaw: zone?.spawn?.yaw ?? Math.PI,
        speed: 0,
        stamina: 100,
      };
      onDangerState?.({
        active: false,
        label: '',
        reason: '',
        secondsLeft: RESTRICTED_COUNTDOWN_SEC,
        eliminated: false,
      });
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
      avatar.dispose();
      for (const entry of remotes.values()) entry.rig.dispose();
      waterReflector?.dispose?.();
      disposeZoneAssetBundle(assetBundle);
      disposeSceneResources(scene);
      disposeRenderer();
    },
  };
}
