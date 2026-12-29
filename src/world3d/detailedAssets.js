import * as THREE from 'three';
import {
  applySubsurfaceScattering,
  createContactShadow,
  createLampLightCone,
} from './atmosphereFx.js';
import { createClockFaceTexture, createWindowTexture } from './pbrTextures.js';
import { getTerrainHeight } from './terrain.js';

/**
 * Build a smooth, multi-part detailed building / landmark (NO plain cubes!).
 * Includes stone foundation, warm lit windows, sloped tiled roof with eaves,
 * veranda pillars, and warm doorway lantern.
 * @param {{ kind: string, x: number, z: number, radius: number, color: string }} obs
 * @param {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }} roofPbr
 * @param {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }} woodPbr
 * @returns {THREE.Group}
 */
export function buildDetailedLandmark(obs, roofPbr, woodPbr) {
  const group = new THREE.Group();
  const wallColor = new THREE.Color(obs.color ?? '#efe4d2');
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    roughness: 0.85,
    metalness: 0.04,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x7b8085,
    roughness: 0.9,
    metalness: 0.02,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofPbr.map,
    normalMap: roofPbr.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: roofPbr.roughnessMap,
    aoMap: roofPbr.aoMap,
    aoMapIntensity: 0.8,
    roughness: 0.78,
    metalness: 0.08,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodPbr.map,
    normalMap: woodPbr.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: woodPbr.roughnessMap,
    aoMap: woodPbr.aoMap,
    aoMapIntensity: 0.75,
    roughness: 0.88,
  });
  const winMat = new THREE.MeshStandardMaterial({
    map: createWindowTexture(),
    emissive: 0xffb74d,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.2,
  });

  if (obs.kind === 'tower') {
    // Detailed colonial clock tower / monastery spire
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(obs.radius * 0.92, obs.radius * 1.08, 1.4, 8),
      stoneMat
    );
    base.position.y = 0.7;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(obs.radius * 0.72, obs.radius * 0.82, 7.6, 8),
      wallMat
    );
    shaft.position.y = 5.2;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(obs.radius * 0.9, obs.radius * 0.9, 0.5, 8),
      woodMat
    );
    collar.position.y = 9.0;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(obs.radius * 1.05, 3.8, 8), roofMat);
    roof.position.y = 11.15;
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.14, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.7, roughness: 0.25 })
    );
    spire.position.y = 13.5;

    const clockTex = createClockFaceTexture();
    const clockMat = new THREE.MeshStandardMaterial({
      map: clockTex,
      emissive: 0xfff3c4,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    });
    for (let i = 0; i < 4; i += 1) {
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), clockMat);
      const ang = (i * Math.PI) / 2;
      face.position.set(
        Math.sin(ang) * (obs.radius * 0.78),
        7.5,
        Math.cos(ang) * (obs.radius * 0.78)
      );
      face.rotation.y = ang;
      group.add(face);
    }
    group.add(base, shaft, collar, roof, spire);
  } else if (obs.kind === 'arch') {
    const pillarGeo = new THREE.CylinderGeometry(0.65, 0.78, 5.4, 12);
    const leftPillar = new THREE.Mesh(pillarGeo, wallMat);
    leftPillar.position.set(-obs.radius * 0.85, 2.7, 0);
    const rightPillar = new THREE.Mesh(pillarGeo, wallMat);
    rightPillar.position.set(obs.radius * 0.85, 2.7, 0);
    const archCurve = new THREE.Mesh(
      new THREE.TorusGeometry(obs.radius * 0.85, 0.62, 10, 24, Math.PI),
      wallMat
    );
    archCurve.position.y = 5.2;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.5, 10), roofMat);
    crown.position.y = 8.4;
    group.add(leftPillar, rightPillar, archCurve, crown);
  } else if (obs.kind === 'planter') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(obs.radius, 0.32, 10, 28), stoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.55;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(obs.radius * 1.02, obs.radius * 1.08, 0.6, 24),
      stoneMat
    );
    base.position.y = 0.3;
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(obs.radius * 0.88, 24),
      new THREE.MeshStandardMaterial({
        color: 0x1d8bb8,
        roughness: 0.12,
        metalness: 0.55,
      })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.56;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 1.4, 10), stoneMat);
    spout.position.y = 1.0;
    group.add(base, rim, pool, spout);
  } else {
    // Detailed house / homestay / station / booth
    const w = obs.radius * 1.9;
    const d = obs.radius * 1.45;
    const h = obs.kind === 'station' ? 3.8 : 3.5;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.55, d + 0.6), stoneMat);
    plinth.position.y = 0.275;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = 0.55 + h / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(obs.radius * 1.55, 2.3, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.18, 1, 0.92);
    roof.position.y = 0.55 + h + 1.1;

    // Door + warm lit windows
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.14), woodMat);
    door.position.set(0, 1.5, d / 2 + 0.04);
    const winL = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), winMat);
    winL.position.set(-w * 0.28, 2.45, d / 2 + 0.03);
    const winR = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), winMat);
    winR.position.set(w * 0.28, 2.45, d / 2 + 0.03);

    // Warm hanging porch lantern
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd56b })
    );
    lantern.position.set(0, 2.95, d / 2 + 0.35);

    group.add(plinth, body, roof, door, winL, winR, lantern);
  }

  group.add(createContactShadow((obs.radius ?? 2) * 1.45, 0.52));
  group.traverse((child) => {
    if (child.isMesh && child.renderOrder !== 1) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return group;
}

/**
 * Build a detailed, rounded multi-part Indian trip vehicle with wheels, glass & headlamps.
 * @param {string} vehicleType
 * @returns {THREE.Group}
 */
export function buildDetailedVehicle(vehicleType) {
  const group = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2429, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7de,
    metalness: 0.78,
    roughness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8ad0f0,
    metalness: 0.65,
    roughness: 0.12,
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0 });

  function makeWheel(x, z, r = 0.52) {
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 10, 20), tireMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.14, 12), rimMat);
    hub.rotation.x = Math.PI / 2;
    wheel.add(tire, hub);
    wheel.position.set(x, r + 0.08, z);
    return wheel;
  }

  if (vehicleType === 'toy-train') {
    const boiler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.92, 3.6, 18),
      new THREE.MeshStandardMaterial({ color: 0x1a5b88, metalness: 0.35, roughness: 0.4 })
    );
    boiler.rotation.z = Math.PI / 2;
    boiler.position.set(0.7, 1.55, 0);
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.35, 2.15),
      new THREE.MeshStandardMaterial({ color: 0x164a70, metalness: 0.3, roughness: 0.45 })
    );
    cab.position.set(-1.7, 1.85, 0);
    const chimney = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.3, 1.15, 14),
      new THREE.MeshStandardMaterial({ color: 0x1d2328, metalness: 0.5, roughness: 0.4 })
    );
    chimney.position.set(1.9, 2.55, 0);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), lampMat);
    lamp.position.set(2.55, 1.55, 0);
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.42, 2.05),
      new THREE.MeshStandardMaterial({ color: 0x262c32, roughness: 0.6 })
    );
    chassis.position.set(-0.1, 0.72, 0);

    const coach = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 2.05, 2.05),
      new THREE.MeshStandardMaterial({ color: 0xc93b3b, roughness: 0.45, metalness: 0.15 })
    );
    coach.position.set(-5.8, 1.65, 0);
    const coachRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 4.75, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.5 })
    );
    coachRoof.rotation.z = Math.PI / 2;
    coachRoof.position.set(-5.8, 2.6, 0);

    group.add(
      boiler,
      cab,
      chimney,
      lamp,
      chassis,
      coach,
      coachRoof,
      makeWheel(1.4, 1.05),
      makeWheel(1.4, -1.05),
      makeWheel(-1.4, 1.05),
      makeWheel(-1.4, -1.05),
      makeWheel(-4.6, 1.02),
      makeWheel(-4.6, -1.02),
      makeWheel(-7.0, 1.02),
      makeWheel(-7.0, -1.02)
    );
  } else if (vehicleType === 'scooter') {
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.45, 1.15, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.35 })
    );
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.72, 0);
    const front = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 1.05, 10),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.35 })
    );
    front.position.set(0, 1.15, 0.85);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 8), rimMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.65, 0.85);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lampMat);
    lamp.position.set(0, 1.4, 1.02);
    const wF = makeWheel(0, 0.88, 0.36);
    wF.rotation.y = Math.PI / 2;
    const wB = makeWheel(0, -0.82, 0.36);
    wB.rotation.y = Math.PI / 2;
    group.add(body, front, handle, lamp, wF, wB);
  } else if (vehicleType === 'houseboat' || vehicleType === 'shikara') {
    const hull = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 0.75, 6.8, 12),
      new THREE.MeshStandardMaterial({ color: 0x5d3b22, roughness: 0.78 })
    );
    hull.rotation.z = Math.PI / 2;
    hull.scale.set(1, 0.55, 1);
    hull.position.y = 0.65;
    const canopyColor = vehicleType === 'shikara' ? 0xb91c1c : 0xc6975d;
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 4.2, 14, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.72 })
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.position.set(0, 1.05, 0);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lampMat);
    lantern.position.set(2.4, 1.55, 0);
    group.add(hull, canopy, lantern);
  } else {
    // Tempo Traveller / 4x4 Sumo
    const paint = new THREE.MeshStandardMaterial({
      color: vehicleType === 'tempo' ? 0xf8fafc : 0x334b63,
      roughness: 0.32,
      metalness: 0.38,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.6, 4.8), paint);
    body.position.y = 1.28;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 4.2), paint);
    roof.position.y = 2.22;
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.85), glassMat);
    windshield.position.set(0, 1.62, 2.42);
    const headL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lampMat);
    headL.position.set(-0.78, 1.0, 2.42);
    const headR = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lampMat);
    headR.position.set(0.78, 1.0, 2.42);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.22, 3.1), rimMat);
    rack.position.y = 2.48;
    group.add(
      body,
      roof,
      windshield,
      headL,
      headR,
      rack,
      makeWheel(1.18, 1.48),
      makeWheel(-1.18, 1.48),
      makeWheel(1.18, -1.48),
      makeWheel(-1.18, -1.48)
    );
  }

  const vShadow = createContactShadow(
    vehicleType === 'toy-train' ? 5.2 : vehicleType === 'scooter' ? 1.8 : 3.4,
    0.58
  );
  vShadow.position.x = vehicleType === 'toy-train' ? -2.2 : 0;
  group.add(vShadow);
  group.traverse((child) => {
    if (child.isMesh && child.renderOrder !== 1) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return group;
}

/**
 * Scatter smooth, layered organic trees, boulders, and street lamps across the BIG terrain.
 * Uses InstancedMesh so hundreds of scenic trees render in just a few draw calls!
 * @param {THREE.Scene} scene
 * @param {string} biome
 * @param {string} treeType
 * @param {boolean} lowQuality
 */
export function populateBigEnvironment(
  scene,
  biome,
  treeType,
  lowQuality,
  sunDir = new THREE.Vector3(0.5, 0.7, 0.4)
) {
  const treeCount = lowQuality ? 65 : 130;
  const dummy = new THREE.Object3D();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: treeType === 'palm' ? 0x8f6b47 : 0x5c422c,
    roughness: 0.92,
  });
  const leafColor = treeType === 'chinar' ? 0xc2410c : treeType === 'palm' ? 0x2f855a : 0x2b613e;
  const sssColor = treeType === 'chinar' ? 0xff9b3a : 0x9ce05a;
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.82 });
  const leafMatTop = new THREE.MeshStandardMaterial({
    color: new THREE.Color(leafColor).offsetHSL(0.01, 0, 0.06),
    roughness: 0.78,
  });
  if (!lowQuality) {
    applySubsurfaceScattering(leafMat, sunDir, sssColor, 0.52);
    applySubsurfaceScattering(leafMatTop, sunDir, sssColor, 0.6);
  }

  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.34, treeType === 'palm' ? 5.6 : 3.0, 8),
    trunkMat,
    treeCount
  );
  const tier1 = new THREE.InstancedMesh(
    treeType === 'pine'
      ? new THREE.ConeGeometry(2.3, 3.6, 10)
      : new THREE.SphereGeometry(2.1, 10, 8),
    leafMat,
    treeCount
  );
  const tier2 = new THREE.InstancedMesh(
    treeType === 'pine'
      ? new THREE.ConeGeometry(1.7, 3.0, 10)
      : new THREE.SphereGeometry(1.5, 10, 8),
    leafMatTop,
    treeCount
  );

  let placed = 0;
  let i = 0;
  while (placed < treeCount && i < treeCount * 4) {
    i += 1;
    const angle = i * 2.39996; // golden angle spiral for natural spacing
    const dist = 29 + Math.sqrt(i / (treeCount * 2)) * 92;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (biome === 'goa' && z < -34) continue;
    if (Math.abs(x) < 5 || Math.abs(z + 4) < 5) continue;

    const y = getTerrainHeight(x, z, biome);
    const scale = 0.82 + ((i * 19) % 10) * 0.06;

    dummy.position.set(x, y + (treeType === 'palm' ? 2.8 : 1.5) * scale, z);
    dummy.rotation.set(0, angle, treeType === 'palm' ? 0.1 : 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(x, y + (treeType === 'palm' ? 5.4 : 3.9) * scale, z);
    dummy.scale.set(
      scale * (treeType === 'palm' ? 1.35 : 1),
      scale * (treeType === 'palm' ? 0.45 : 1),
      scale * (treeType === 'palm' ? 1.35 : 1)
    );
    dummy.updateMatrix();
    tier1.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(x, y + (treeType === 'palm' ? 6.0 : 5.7) * scale, z);
    dummy.scale.set(scale * 0.9, scale * (treeType === 'palm' ? 0.4 : 1), scale * 0.9);
    dummy.updateMatrix();
    tier2.setMatrixAt(placed, dummy.matrix);

    placed += 1;
  }

  trunks.count = placed;
  tier1.count = placed;
  tier2.count = placed;
  trunks.receiveShadow = true;
  tier1.receiveShadow = true;
  scene.add(trunks, tier1, tier2);

  // Smooth mossy boulders for natural terrain grounding
  const rockCount = lowQuality ? 22 : 44;
  const rockGeo = new THREE.DodecahedronGeometry(1.1, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7a8288, roughness: 0.95 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  for (let r = 0; r < rockCount; r += 1) {
    const a = r * 1.618 * Math.PI;
    const d = 18 + (r % 12) * 8;
    const rx = Math.cos(a) * d;
    const rz = Math.sin(a) * d;
    const ry = getTerrainHeight(rx, rz, biome);
    dummy.position.set(rx, ry + 0.35, rz);
    dummy.scale.set(0.8 + (r % 3) * 0.4, 0.55 + (r % 2) * 0.3, 0.8 + ((r + 1) % 3) * 0.35);
    dummy.rotation.set(r, a, 0);
    dummy.updateMatrix();
    rocks.setMatrixAt(r, dummy.matrix);
  }
  scene.add(rocks);

  // Warm road lamps lining the main promenade
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x2f3740,
    metalness: 0.65,
    roughness: 0.35,
  });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
  for (const [lx, lz] of [
    [-3.6, 18],
    [3.6, 18],
    [-3.6, 4],
    [3.6, 4],
    [-3.6, -14],
    [3.6, -14],
  ]) {
    const ly = getTerrainHeight(lx, lz, biome);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.2, 8), poleMat);
    pole.position.set(lx, ly + 2.1, lz);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bulbMat);
    globe.position.set(lx, ly + 4.35, lz);
    const lampShadow = createContactShadow(0.75, 0.42);
    lampShadow.position.set(lx, ly + 0.05, lz);
    scene.add(pole, globe, lampShadow);
    if (!lowQuality) {
      const cone = createLampLightCone(0xffdc8a);
      cone.position.set(lx, ly + 2.25, lz);
      scene.add(cone);
    }
  }
}
