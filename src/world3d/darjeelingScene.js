import * as THREE from 'three';
import { findNearestStation } from '../game/movement.js';
import { stepSimulation } from '../game/simulation.js';
import { createAvatarRig } from './avatarRig.js';
import { createThirdPersonCamera } from './cameraRig.js';
import { createManagedRenderer, disposeSceneResources } from './renderer.js';

/**
 * Create the stylized low-poly Darjeeling Town Square 3D hub.
 * Lazy-loaded via dynamic import so Home & Lobby stay tiny.
 * @param {{
 *   container: HTMLElement,
 *   hub: Record<string, any>,
 *   initialRole?: string,
 *   lowQuality?: boolean,
 *   onStationChange?: (station: Record<string, any> | null) => void,
 *   onDebugStats?: (stats: { fps: number, drawCalls: number, triangles: number }) => void,
 *   onContextLost?: () => void
 * }} options
 */
export function mountDarjeelingScene({
  container,
  hub,
  initialRole = 'leader',
  lowQuality = false,
  onStationChange,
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
  const fogColor = new THREE.Color(hub.weather?.fogColor ?? '#d7ebf2');
  scene.background = fogColor;
  scene.fog = new THREE.FogExp2(fogColor.getHex(), lowQuality ? 0.011 : 0.0135);

  const camRig = createThirdPersonCamera(initialSize.aspect);

  // Cheap warm/cool mobile lighting (zero dynamic shadow maps!)
  const hemiLight = new THREE.HemisphereLight(0xf3fbff, 0x5f7a5b, 1.35);
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
  sunLight.position.set(18, 28, 16);
  scene.add(hemiLight, sunLight);

  const half = hub.halfExtent ?? 36;

  // Ground plane (misty emerald town plaza + tea-hill rim)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 2 + 6, half * 2 + 6),
    new THREE.MeshStandardMaterial({ color: 0x7fb07d, flatShading: true })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Stone Mall Road cross paths for spatial orientation
  const roadMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, flatShading: true });
  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(5.6, half * 2 - 4), roadMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.y = 0.015;
  const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 - 12, 4.8), roadMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.set(0, 0.018, -4);
  scene.add(roadNS, roadEW);

  // Distant low-poly Kanchenjunga mountains (north horizon -Z)
  const peakMat = new THREE.MeshStandardMaterial({ color: 0xd9eef7, flatShading: true });
  const peakSpecs = [
    [-34, -64, 24, 30],
    [-8, -70, 28, 38],
    [22, -66, 26, 32],
    [44, -62, 20, 24],
  ];
  for (const [px, pz, r, h] of peakSpecs) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), peakMat);
    peak.position.set(px, h / 2 - 2, pz);
    scene.add(peak);
  }

  // Instanced low-poly pine trees around perimeter (1 draw call!)
  const treeCount = lowQuality ? 20 : 34;
  const trunkMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.28, 0.36, 2.2, 5),
    new THREE.MeshStandardMaterial({ color: 0x6b4f35, flatShading: true }),
    treeCount
  );
  const foliageMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.75, 4.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x2f6d48, flatShading: true }),
    treeCount
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i += 1) {
    const angle = (i / treeCount) * Math.PI * 2;
    const dist = half - 2.5 + (i % 3) * 1.4;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    dummy.position.set(tx, 1.1, tz);
    dummy.scale.setScalar(0.85 + (i % 4) * 0.14);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.8, tz);
    dummy.updateMatrix();
    foliageMesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(trunkMesh, foliageMesh);

  // Landmarks / collision obstacles (matching hub JSON exactly!)
  for (const obs of hub.obstacles ?? []) {
    const color = new THREE.Color(obs.color ?? '#d9cbb8');
    const mat = new THREE.MeshStandardMaterial({ color, flatShading: true });
    let mesh;
    if (obs.kind === 'tower') {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(obs.radius * 1.6, 8.5, obs.radius * 1.6), mat);
      mesh.position.set(obs.x, 4.25, obs.z);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(obs.radius * 1.5, 2.6, 4),
        new THREE.MeshStandardMaterial({ color: 0x8b3a2b, flatShading: true })
      );
      roof.position.set(obs.x, 9.8, obs.z);
      roof.rotation.y = Math.PI / 4;
      scene.add(roof);
    } else if (obs.kind === 'station') {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(obs.radius * 2, 4.0, obs.radius * 1.4), mat);
      mesh.position.set(obs.x, 2, obs.z);
      // Iconic blue Darjeeling Toy Train parked beside the shed
      const engine = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 2.2, 2.0),
        new THREE.MeshStandardMaterial({ color: 0x1e5c8a, flatShading: true })
      );
      engine.position.set(obs.x + 1.2, 1.1, obs.z - obs.radius * 1.1);
      scene.add(engine);
    } else if (obs.kind === 'planter') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(obs.radius, obs.radius * 1.1, 1.0, 8), mat);
      mesh.position.set(obs.x, 0.5, obs.z);
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(obs.radius * 1.8, 3.6, obs.radius * 1.4), mat);
      mesh.position.set(obs.x, 1.8, obs.z);
    }
    scene.add(mesh);
  }

  // Interactive role stations with pulsing rings & floating beacons
  /** @type {Array<{ ring: THREE.Mesh, beacon: THREE.Mesh, station: Record<string, any> }>} */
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
    beacon.position.set(station.x, 3.2, station.z);
    scene.add(beacon);

    stationVisuals.push({ ring, beacon, station });
  }

  // Steam puffs rising gently over the momo stall
  const steamParticles = [];
  const momoStation = (hub.stations ?? []).find((s) => s.id === 'momo-stall');
  if (momoStation && !lowQuality) {
    const puffMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
    });
    for (let i = 0; i < 6; i += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), puffMat);
      puff.position.set(momoStation.x, 2.2 + i * 0.45, momoStation.z);
      scene.add(puff);
      steamParticles.push({ mesh: puff, phase: i * 1.1 });
    }
  }

  // Local player avatar
  const avatar = createAvatarRig(initialRole);
  scene.add(avatar.group);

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
  let frameCount = 0;
  let fpsTimer = 0;
  let disposed = false;

  // Camera horizontal orbit drag on canvas
  let dragX = null;
  function onPointerDown(event) {
    dragX = event.clientX;
  }
  function onPointerMove(event) {
    if (dragX === null) {
      return;
    }
    const delta = event.clientX - dragX;
    dragX = event.clientX;
    camRig.addOrbit(-delta * 0.008);
  }
  function onPointerUp() {
    dragX = null;
  }
  function onResize() {
    const size = resize();
    camRig.setAspect(size.aspect);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('resize', onResize);

  camRig.update(simState.players.local, 0.016, true);

  function tick(now) {
    if (disposed) {
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    // Rotate input vector by camera orbit yaw so "up" always moves away from camera!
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

    // Subtle beacon bob & steam animation
    const t = now * 0.002;
    for (const vis of stationVisuals) {
      vis.beacon.rotation.y = t;
      vis.beacon.position.y = 3.15 + (reducedMotion ? 0 : Math.sin(t * 2 + vis.station.x) * 0.25);
    }
    for (const puff of steamParticles) {
      const cycle = (t * 0.6 + puff.phase) % 2.5;
      puff.mesh.position.y = 2.1 + cycle * 1.1;
      puff.mesh.scale.setScalar(0.6 + cycle * 0.4);
    }

    const nearest = findNearestStation(player, hub.stations ?? []);
    const nextId = nearest?.id ?? null;
    if (nextId !== activeStationId) {
      activeStationId = nextId;
      if (onStationChange) {
        onStationChange(nearest);
      }
    }

    renderer.render(scene, camRig.camera);

    // Debug FPS / draw calls (~2 Hz update)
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
      rawInput = {
        dx: input.dx ?? 0,
        dz: input.dz ?? 0,
        sprint: Boolean(input.sprint),
      };
    },
    setRole(roleId) {
      avatar.setRole(roleId);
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
      disposeSceneResources(scene);
      disposeRenderer();
    },
  };
}
