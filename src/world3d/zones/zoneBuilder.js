import * as THREE from 'three';
import {
  applySubsurfaceScattering,
  createContactShadow,
  createLampLightCone,
} from '../atmosphereFx.js';
import { loadInstancedModelParts } from '../assetManager.js';
import { SpatialColliderGrid } from '../collision.js';
import { buildDetailedLandmark, buildDetailedVehicle } from '../detailedAssets.js';
import {
  buildChunkedOpenWorldTerrain,
  buildOpenWorldRoadMeshes,
  getZoneRoadCurves,
  getZoneTerrainHeight,
} from '../openWorldTerrain.js';
import { createTextSprite } from '../textures.js';
import { getZoneConfig, OPEN_WORLD_HALF_EXTENT } from './zoneConfig.js';

const MODEL_HEIGHTS = {
  boulder_01: 2.8,
  rock_07: 1.9,
  rock_09: 1.5,
  stone_01: 0.95,
  grass_medium_01: 0.9,
  fern_02: 0.85,
  shrub_01: 1.65,
  street_lamp_01: 4.8,
  street_lamp_02: 4.6,
  painted_wooden_bench: 0.92,
  wooden_crate_01: 0.82,
  stone_fire_pit: 0.65,
  wooden_lantern_01: 0.68,
  brass_diya_lantern: 0.45,
};

/**
 * Deterministic pseudo-random helper so every zone populates identically for all players.
 * @param {number} seed
 */
function makeFastRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Build a tall stone/timber highway Transition Gate connecting to the next or previous place.
 * @param {string} targetName
 * @param {string} directionLabel
 * @param {number} accentHex
 * @returns {THREE.Group}
 */
function buildTransitionGate(targetName, directionLabel, accentHex) {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c636a, roughness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.45,
    metalness: 0.25,
  });

  const leftP = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.85, 7.6, 12), stoneMat);
  leftP.position.set(-4.6, 3.8, 0);
  const rightP = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.85, 7.6, 12), stoneMat);
  rightP.position.set(4.6, 3.8, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.35, 1.4), trimMat);
  beam.position.set(0, 7.4, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.45, 2.3), stoneMat);
  roof.position.set(0, 8.3, 0);

  const sign = createTextSprite(
    `${directionLabel}: ${targetName}`,
    'rgba(18, 28, 38, 0.92)',
    '#ffe082'
  );
  sign.position.set(0, 9.9, 0);
  sign.scale.set(9.5, 2.3, 1);

  group.add(leftP, rightP, beam, roof, sign, createContactShadow(6.0, 0.48));
  group.traverse((c) => {
    if (c.isMesh && c.renderOrder !== 1) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return group;
}

/**
 * Scatter InstancedMesh copies of a normalized Poly Haven GLB model across placements.
 * @param {THREE.Group} parent
 * @param {Array<{ geometry: THREE.BufferGeometry, material: THREE.Material }>} parts
 * @param {Array<{ x: number, y: number, z: number, rotY: number, scale: number }>} transforms
 * @param {boolean} castShadow
 */
function addInstancedModelGroup(parent, parts, transforms, castShadow = false) {
  if (!parts || parts.length === 0 || transforms.length === 0) return;
  const dummy = new THREE.Object3D();
  for (const part of parts) {
    const inst = new THREE.InstancedMesh(part.geometry, part.material, transforms.length);
    for (let i = 0; i < transforms.length; i += 1) {
      const t = transforms[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    parent.add(inst);
  }
}

/**
 * Build a complete 10-minute (1,200 x 1,200 m, ~3.2 km loop road) modular open-world zone!
 * Places:
 * - Chunked 3x3 heightmap terrain with real Poly Haven PBR maps
 * - Draped ~3.2 km loop road + North/South connector highway
 * - 10 spaced-out role stations along the scenic loop (with Town Square central anchor)
 * - Landmarks, hero vehicle, North/South zone transition gates
 * - Hundreds/thousands of instanced SSS trees + real Poly Haven scanned rocks, grass, ferns, benches, crates & street lamps!
 * @param {{
 *   zoneId: string,
 *   hub: Record<string, any>,
 *   terrainPbr: any,
 *   roadPbr: any,
 *   roofPbr: any,
 *   woodPbr: any,
 *   sunDir: THREE.Vector3,
 *   lowQuality: boolean,
 *   onProgress?: (msg: string) => void,
 * }} opts
 */
export async function buildOpenWorldZone({
  zoneId,
  hub,
  terrainPbr,
  roadPbr,
  roofPbr,
  woodPbr,
  sunDir,
  lowQuality,
  onProgress,
}) {
  const cfg = getZoneConfig(zoneId);
  const biome = cfg.id;
  const rng = makeFastRng(cfg.order * 9187 + 42);
  const zoneGroup = new THREE.Group();
  const colliderGrid = new SpatialColliderGrid(24, OPEN_WORLD_HALF_EXTENT);

  onProgress?.(`Shaping ${cfg.name} 1.2 km valley...`);
  const curves = getZoneRoadCurves(biome);
  zoneGroup.add(buildChunkedOpenWorldTerrain(biome, terrainPbr, lowQuality));
  zoneGroup.add(buildOpenWorldRoadMeshes(biome, curves, roadPbr));

  // Pre-sample loop road points so foliage avoids overlapping the road surface
  const roadSamples = curves.loop.getSpacedPoints(180).concat(curves.connector.getSpacedPoints(70));
  function isNearRoad(x, z, minClear = 6.2) {
    const rSq = minClear * minClear;
    for (let i = 0; i < roadSamples.length; i += 2) {
      const dx = x - roadSamples[i].x;
      const dz = z - roadSamples[i].z;
      if (dx * dx + dz * dz < rSq) return true;
    }
    return false;
  }

  // Register central town square obstacles & detailed landmarks right around spawn
  for (const obs of hub.obstacles ?? []) {
    const lx = obs.x * 1.15;
    const lz = obs.z * 1.15;
    const landmark = buildDetailedLandmark(obs, roofPbr, woodPbr);
    landmark.position.set(lx, getZoneTerrainHeight(lx, lz, biome), lz);
    zoneGroup.add(landmark);
    colliderGrid.addCircle(lx, lz, (obs.radius ?? 2.4) + 0.6);
  }

  // Hero trip vehicle near Town Square hub
  const vehicle = buildDetailedVehicle(cfg.vehicle);
  const vx = -16;
  const vz = 22;
  vehicle.position.set(vx, Math.max(getZoneTerrainHeight(vx, vz, biome), 0), vz);
  zoneGroup.add(vehicle);
  colliderGrid.addCircle(vx, vz, 3.2);

  // Additional scenic roadside cottages/pavilions spaced around the 3.2 km loop
  for (let i = 1; i <= 7; i += 1) {
    const t = i / 8;
    const p = curves.loop.getPoint(t);
    const tangent = curves.loop.getTangent(t);
    const side = i % 2 === 0 ? 1 : -1;
    const px = p.x + -tangent.z * 16 * side;
    const pz = p.z + tangent.x * 16 * side;
    if (getZoneTerrainHeight(px, pz, biome) < -0.5) continue;
    const cottage = buildDetailedLandmark(
      {
        kind: i % 3 === 0 ? 'tower' : 'house',
        x: px,
        z: pz,
        radius: 3.4,
        color: i % 2 === 0 ? '#e6dac4' : '#d28967',
      },
      roofPbr,
      woodPbr
    );
    cottage.position.set(px, getZoneTerrainHeight(px, pz, biome), pz);
    cottage.rotation.y = Math.atan2(-tangent.x * side, -tangent.z * side);
    zoneGroup.add(cottage);
    colliderGrid.addCircle(px, pz, 4.2);
  }

  // Spread the 10 interactive role stations cleanly around the town + ~3.2 km loop road
  const placedStations = [];
  const stationVisuals = [];
  const rawStations = hub.stations ?? [];
  for (let i = 0; i < rawStations.length; i += 1) {
    const baseSt = rawStations[i];
    let sx;
    let sz;
    if (i === 0) {
      // Keep Map Board right in front of player spawn for immediate orientation
      sx = 0;
      sz = 8;
    } else if (i === rawStations.length - 1) {
      // Departure Gate sits right along the northern overlook near the road connector
      const depPt = curves.connector.getPoint(0.72);
      sx = depPt.x + 8;
      sz = depPt.z;
    } else {
      // Distribute roles around the scenic 3.2 km loop so the journey visits every landmark!
      const t = (i / (rawStations.length - 1)) * 0.92 + 0.04;
      const p = curves.loop.getPoint(t);
      const tan = curves.loop.getTangent(t);
      const side = i % 2 === 0 ? 1 : -1;
      sx = p.x + -tan.z * 7.5 * side;
      sz = p.z + tan.x * 7.5 * side;
    }
    const sy = Math.max(getZoneTerrainHeight(sx, sz, biome), -0.1);
    const station = { ...baseSt, x: Math.round(sx), z: Math.round(sz) };
    placedStations.push(station);

    const color = new THREE.Color(station.color ?? '#0f6f86');
    const kiosk = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 0.35, 16),
      new THREE.MeshStandardMaterial({
        map: roadPbr.map,
        normalMap: roadPbr.normalMap,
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
      new THREE.ConeGeometry(1.6, 1.0, 16),
      new THREE.MeshStandardMaterial({
        map: roofPbr.map,
        normalMap: roofPbr.normalMap,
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
    zoneGroup.add(kiosk);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(station.radius, station.radius + 0.45, 36),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(station.x, sy + 0.12, station.z);
    zoneGroup.add(ring);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5, 1),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.7,
        roughness: 0.18,
      })
    );
    beacon.position.set(station.x, sy + 4.1, station.z);
    zoneGroup.add(beacon);

    // Tall vertical light pillar so players can spot POIs across the 1.2 km valley!
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.38, 22, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    pillar.position.set(station.x, sy + 11.5, station.z);
    zoneGroup.add(pillar);

    const sign = createTextSprite(station.label, 'rgba(20,30,40,0.88)', '#ffffff');
    sign.position.set(station.x, sy + 5.6, station.z);
    sign.scale.set(5.4, 1.35, 1);
    zoneGroup.add(sign);

    stationVisuals.push({ ring, beacon, station, baseY: sy + 4.1 });
  }

  // Add North (Next Place) & South (Previous Place) highway transition gates!
  const northEnd = curves.connector.getPoint(1);
  const southEnd = curves.connector.getPoint(0);
  const nextCfg = getZoneConfig(cfg.nextZoneId);
  const prevCfg = getZoneConfig(cfg.prevZoneId);

  const northGate = buildTransitionGate(nextCfg.name, 'NEXT ZONE →', 0x0f766e);
  northGate.position.set(
    northEnd.x,
    Math.max(getZoneTerrainHeight(northEnd.x, northEnd.z, biome), 0),
    northEnd.z
  );
  zoneGroup.add(northGate);
  placedStations.push({
    id: `travel-${nextCfg.id}`,
    role: 'travel',
    targetZoneId: nextCfg.id,
    label: `Road to ${nextCfg.name}`,
    actionLabel: `Travel to ${nextCfg.name} →`,
    color: '#0f766e',
    x: northEnd.x,
    z: northEnd.z,
    radius: 5.5,
    cost: 0,
  });

  const southGate = buildTransitionGate(prevCfg.name, '← PREV ZONE', 0x4f46e5);
  southGate.position.set(
    southEnd.x,
    Math.max(getZoneTerrainHeight(southEnd.x, southEnd.z, biome), 0),
    southEnd.z
  );
  zoneGroup.add(southGate);
  placedStations.push({
    id: `travel-${prevCfg.id}`,
    role: 'travel',
    targetZoneId: prevCfg.id,
    label: `Road to ${prevCfg.name}`,
    actionLabel: `← Travel to ${prevCfg.name}`,
    color: '#4f46e5',
    x: southEnd.x,
    z: southEnd.z,
    radius: 5.5,
    cost: 0,
  });

  // High-performance InstancedMesh forest (1,200 m valley filled with hundreds of SSS trees!)
  const treeCount = lowQuality ? 260 : 620;
  const dummy = new THREE.Object3D();
  const leafColor =
    cfg.accentTree === 'chinar' ? 0xb9380c : cfg.accentTree === 'palm' ? 0x2f855a : 0x2b613e;
  const sssColor = cfg.accentTree === 'chinar' ? 0xff9b3a : 0x9ce05a;
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.82 });
  const leafMatTop = new THREE.MeshStandardMaterial({
    color: new THREE.Color(leafColor).offsetHSL(0.01, 0, 0.06),
    roughness: 0.78,
  });
  if (!lowQuality) {
    applySubsurfaceScattering(leafMat, sunDir, sssColor, 0.5);
    applySubsurfaceScattering(leafMatTop, sunDir, sssColor, 0.58);
  }
  const trunkMat = new THREE.MeshStandardMaterial({
    color: cfg.accentTree === 'palm' ? 0x8f6b47 : 0x5c422c,
    roughness: 0.92,
  });
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.24, 0.44, cfg.accentTree === 'palm' ? 8.2 : 4.2, 7),
    trunkMat,
    treeCount
  );
  const tier1 = new THREE.InstancedMesh(
    cfg.accentTree === 'pine'
      ? new THREE.ConeGeometry(3.6, 6.2, 8)
      : new THREE.SphereGeometry(3.2, 9, 7),
    leafMat,
    treeCount
  );
  const tier2 = new THREE.InstancedMesh(
    cfg.accentTree === 'pine'
      ? new THREE.ConeGeometry(2.5, 4.8, 8)
      : new THREE.SphereGeometry(2.2, 9, 7),
    leafMatTop,
    treeCount
  );

  let placedTrees = 0;
  let attempts = 0;
  while (placedTrees < treeCount && attempts < treeCount * 6) {
    attempts += 1;
    const x = (rng() - 0.5) * 1080;
    const z = (rng() - 0.5) * 1080;
    if (Math.hypot(x, z) < 38) continue;
    const y = getZoneTerrainHeight(x, z, biome);
    if (y < 0.2 || y > 46) continue;
    if (isNearRoad(x, z, 9.5)) continue;
    if (!colliderGrid.isClear(x, z, 3.0)) continue;

    const scale = 0.85 + rng() * 0.95;
    dummy.position.set(x, y + (cfg.accentTree === 'palm' ? 4.1 : 2.1) * scale, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, cfg.accentTree === 'palm' ? 0.08 : 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(placedTrees, dummy.matrix);

    dummy.position.set(x, y + (cfg.accentTree === 'palm' ? 8.0 : 5.8) * scale, z);
    dummy.scale.set(
      scale * (cfg.accentTree === 'palm' ? 1.45 : 1),
      scale * (cfg.accentTree === 'palm' ? 0.42 : 1),
      scale * (cfg.accentTree === 'palm' ? 1.45 : 1)
    );
    dummy.updateMatrix();
    tier1.setMatrixAt(placedTrees, dummy.matrix);

    dummy.position.set(x, y + (cfg.accentTree === 'palm' ? 8.8 : 8.5) * scale, z);
    dummy.scale.set(scale * 0.88, scale * (cfg.accentTree === 'palm' ? 0.35 : 1), scale * 0.88);
    dummy.updateMatrix();
    tier2.setMatrixAt(placedTrees, dummy.matrix);

    colliderGrid.addCircle(x, z, 0.7 * scale);
    placedTrees += 1;
  }
  trunks.count = placedTrees;
  tier1.count = placedTrees;
  tier2.count = placedTrees;
  trunks.receiveShadow = true;
  tier1.receiveShadow = true;
  zoneGroup.add(trunks, tier1, tier2);

  // Load real optimized Poly Haven CC0 GLB props & scatter via InstancedMesh!
  onProgress?.(`Loading scanned ${cfg.name} rocks, lamps & foliage...`);
  const allSlugs = [
    ...cfg.models.rocks,
    ...cfg.models.foliage,
    cfg.models.lamp,
    ...cfg.models.props,
  ];
  const uniqueSlugs = [...new Set(allSlugs)];
  const loadedParts = {};
  await Promise.all(
    uniqueSlugs.map(async (slug) => {
      loadedParts[slug] = await loadInstancedModelParts(slug, MODEL_HEIGHTS[slug] ?? 1.5);
    })
  );

  // Scatter real scanned rocks & boulders with colliders
  for (const slug of cfg.models.rocks) {
    const parts = loadedParts[slug];
    if (!parts) continue;
    const target = lowQuality ? 28 : 65;
    const transforms = [];
    for (let i = 0; i < target * 3 && transforms.length < target; i += 1) {
      const x = (rng() - 0.5) * 980;
      const z = (rng() - 0.5) * 980;
      if (Math.hypot(x, z) < 30 || isNearRoad(x, z, 7.5)) continue;
      const y = getZoneTerrainHeight(x, z, biome);
      if (y < -0.2) continue;
      const scale = 0.7 + rng() * 1.15;
      transforms.push({ x, y: y - 0.15, z, rotY: rng() * Math.PI * 2, scale });
      if (slug === 'boulder_01' || slug === 'rock_07') {
        colliderGrid.addCircle(x, z, 1.3 * scale);
      }
    }
    addInstancedModelGroup(zoneGroup, parts, transforms, !lowQuality && slug === 'boulder_01');
  }

  // Scatter real scanned grass, ferns & shrubs near trails and meadows
  for (const slug of cfg.models.foliage) {
    const parts = loadedParts[slug];
    if (!parts) continue;
    const target = lowQuality ? 65 : 180;
    const transforms = [];
    for (let i = 0; i < target * 3 && transforms.length < target; i += 1) {
      const t = rng();
      const rp = curves.loop.getPoint(t);
      const offset = 5.5 + rng() * 48;
      const ang = rng() * Math.PI * 2;
      const x = rp.x + Math.cos(ang) * offset;
      const z = rp.z + Math.sin(ang) * offset;
      const y = getZoneTerrainHeight(x, z, biome);
      if (y < 0.05 || isNearRoad(x, z, 4.6)) continue;
      transforms.push({ x, y, z, rotY: rng() * Math.PI * 2, scale: 0.75 + rng() * 0.9 });
    }
    addInstancedModelGroup(zoneGroup, parts, transforms, false);
  }

  // Line the ~3.2 km loop road with real scanned street lamps + warm volumetric light cones!
  const lampParts = loadedParts[cfg.models.lamp];
  const lampTransforms = [];
  const lampCount = 46;
  for (let i = 0; i < lampCount; i += 1) {
    const t = i / lampCount;
    const p = curves.loop.getPoint(t);
    const tan = curves.loop.getTangent(t).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const lx = p.x + -tan.z * 4.8 * side;
    const lz = p.z + tan.x * 4.8 * side;
    const ly = Math.max(getZoneTerrainHeight(lx, lz, biome), -0.1);
    lampTransforms.push({ x: lx, y: ly, z: lz, rotY: Math.atan2(tan.x, tan.z), scale: 1 });
    if (!lowQuality && i % 2 === 0) {
      const cone = createLampLightCone(0xffdc8a);
      cone.position.set(lx, ly + 2.4, lz);
      zoneGroup.add(cone);
    }
  }
  addInstancedModelGroup(zoneGroup, lampParts, lampTransforms, false);

  // Scatter benches, wooden crates, fire pits & lanterns around POIs
  for (const slug of cfg.models.props) {
    const parts = loadedParts[slug];
    if (!parts) continue;
    const transforms = [];
    for (let i = 0; i < placedStations.length; i += 1) {
      const st = placedStations[i];
      if (st.role === 'travel') continue;
      const ox = st.x + Math.cos(i * 1.9 + 0.6) * 4.6;
      const oz = st.z + Math.sin(i * 1.9 + 0.6) * 4.6;
      const oy = Math.max(getZoneTerrainHeight(ox, oz, biome), -0.1);
      transforms.push({ x: ox, y: oy, z: oz, rotY: i * 1.1, scale: 1 });
    }
    addInstancedModelGroup(zoneGroup, parts, transforms, false);
  }

  return {
    zoneId: biome,
    config: cfg,
    group: zoneGroup,
    curves,
    loopLength: curves.loopLength,
    colliderGrid,
    stations: placedStations,
    stationVisuals,
    getHeight: (x, z) => getZoneTerrainHeight(x, z, biome),
  };
}
