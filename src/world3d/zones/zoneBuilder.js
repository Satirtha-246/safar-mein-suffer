import * as THREE from 'three';
import { createContactShadow, createLampLightCone } from '../atmosphereFx.js';
import { loadInstancedModelParts } from '../assetManager.js';
import { SpatialColliderGrid } from '../collision.js';
import {
  buildChunkedOpenWorldTerrain,
  buildOpenWorldRoadMeshes,
  getZoneRoadCurves,
  getZoneTerrainHeight,
} from '../openWorldTerrain.js';
import {
  buildBatasiaSpiralLoop,
  buildKanchenjungaRange,
  buildRockGardenWaterfall,
  DARJEELING_LANDMARKS,
  getDarjeelingRealHeight,
  getDarjeelingRoadCurves,
} from '../darjeelingRealMap.js';
import { buildRestrictedZoneVisuals, DARJEELING_RESTRICTED_ZONES } from '../restrictedZones.js';
import { createTextSprite } from '../textures.js';
import { buildDrivableVehicle } from '../vehicles.js';
import { getZoneConfig, OPEN_WORLD_HALF_EXTENT } from './zoneConfig.js';

const MODEL_HEIGHTS = {
  // Diverse biome trees & shrubs
  'nature/pine_1': 11.5,
  'nature/pine_2': 10.2,
  'nature/pine_3': 12.8,
  'nature/pine_snow_1': 11.2,
  'nature/pine_snow_2': 10.4,
  'nature/oak_1': 9.8,
  'nature/oak_2': 8.6,
  'nature/birch_1': 9.2,
  'nature/chinar_1': 11.5,
  'nature/chinar_2': 10.6,
  'nature/willow_1': 8.8,
  'nature/palm_1': 12.2,
  'nature/palm_2': 10.8,
  'nature/palm_3': 11.6,
  'nature/palm_4': 9.8,
  'nature/bush_1': 1.45,
  'nature/bush_2': 1.25,
  // Real scanned foliage & rocks
  boulder_01: 2.9,
  rock_07: 1.9,
  rock_09: 1.5,
  stone_01: 1.0,
  grass_medium_01: 0.9,
  fern_02: 0.85,
  shrub_01: 1.6,
  // Real architectural buildings, stalls & props
  'buildings/cottage_1': 8.6,
  'buildings/cottage_2': 9.2,
  'buildings/cottage_3': 8.2,
  'buildings/cottage_4': 7.8,
  'buildings/balcony_2story': 9.6,
  'buildings/balcony_3story': 12.4,
  'buildings/gable_2story': 9.2,
  'buildings/wide_2story': 9.4,
  'buildings/shop_1story': 5.4,
  'buildings/shack_1story': 4.8,
  'buildings/station_inn': 10.6,
  'buildings/clock_tower': 18.5,
  'buildings/viewpoint_gazebo': 6.6,
  'buildings/market_stall_1': 3.8,
  'buildings/market_stall_2': 3.6,
  'buildings/tent': 3.4,
  'buildings/lamp_single': 5.0,
  'buildings/lamp_double': 5.6,
  'buildings/fence': 1.3,
  'buildings/bench': 0.95,
  'buildings/sign_post': 2.6,
  'buildings/boat': 1.6,
  'buildings/sailboat': 6.2,
  wooden_crate_01: 0.82,
  stone_fire_pit: 0.65,
  wooden_lantern_01: 0.68,
  brass_diya_lantern: 0.45,
};

function makeFastRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Scatter InstancedMesh copies of a normalized GLB model with randomized rotation,
 * subtle natural tilt, and organic scale variation (0.75x - 1.35x).
 */
function addInstancedModelGroup(parent, parts, transforms, castShadow = false) {
  if (!parts || parts.length === 0 || transforms.length === 0) return;
  const dummy = new THREE.Object3D();
  for (const part of parts) {
    const inst = new THREE.InstancedMesh(part.geometry, part.material, transforms.length);
    for (let i = 0; i < transforms.length; i += 1) {
      const t = transforms[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(t.tiltX ?? 0, t.rotY ?? 0, t.tiltZ ?? 0);
      dummy.scale.set(t.sx ?? t.scale ?? 1, t.sy ?? t.scale ?? 1, t.sz ?? t.scale ?? 1);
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
 * Place a single real GLB model group grounded accurately on terrain height.
 */
function placeSingleGlb(parent, parts, x, y, z, rotY = 0, scale = 1, castShadow = true) {
  if (!parts || parts.length === 0) return false;
  const group = new THREE.Group();
  for (const part of parts) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.position.set(x, y, z);
  group.rotation.y = rotY;
  group.scale.setScalar(scale);
  parent.add(group);
  return true;
}

/**
 * Add colorful Tibetan prayer flag strings spanning across the winding hillside road
 * (authentic Darjeeling / Himachal / Arunachal landmark detail!).
 */
function addRoadPrayerFlags(parent, curve, biome, tValues = [0.06, 0.28, 0.52, 0.78]) {
  const colors = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xeab308];
  const flagGeo = new THREE.PlaneGeometry(0.65, 0.48);

  for (const t of tValues) {
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const perp = new THREE.Vector3(-tangent.z, 0, tangent.x);
    const baseY = Math.max(getZoneTerrainHeight(center.x, center.z, biome), 0) + 6.8;

    for (let i = 0; i < 14; i += 1) {
      const f = i / 13 - 0.5;
      const fx = center.x + perp.x * (f * 10.5);
      const fz = center.z + perp.z * (f * 10.5);
      const sag = Math.cos(f * Math.PI) * 1.15;
      const flag = new THREE.Mesh(
        flagGeo,
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide })
      );
      flag.position.set(fx, baseY - sag, fz);
      flag.rotation.y = Math.atan2(tangent.x, tangent.z);
      parent.add(flag);
    }
  }
}

/**
 * Add narrow-gauge Darjeeling Himalayan Railway (DHR) twin iron tracks draped along
 * the hillside right next to the southern Toy Train Station!
 */
function addNarrowGaugeRailway(parent, curve, biome) {
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    metalness: 0.75,
    roughness: 0.35,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.92 });
  const segs = 90;
  const gauge = 1.05;

  function buildTrackRibbon(offsetSide, width) {
    const pos = [];
    const idx = [];
    for (let i = 0; i <= segs; i += 1) {
      const t = 0.0 + (i / segs) * 0.24;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const perp = new THREE.Vector3(-tan.z, 0, tan.x);
      const cx = p.x + perp.x * offsetSide;
      const cz = p.z + perp.z * offsetSide;
      const cy = Math.max(getZoneTerrainHeight(cx, cz, biome), 0) + 0.22;

      pos.push(
        cx - perp.x * width,
        cy,
        cz - perp.z * width,
        cx + perp.x * width,
        cy,
        cz + perp.z * width
      );
      if (i < segs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, railMat);
  }

  parent.add(buildTrackRibbon(5.4 - gauge / 2, 0.09), buildTrackRibbon(5.4 + gauge / 2, 0.09));

  // Wooden rail ties (sleepers) instanced along track
  const tieGeo = new THREE.PlaneGeometry(1.75, 0.28);
  tieGeo.rotateX(-Math.PI / 2);
  const ties = new THREE.InstancedMesh(tieGeo, sleeperMat, segs);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < segs; i += 1) {
    const t = (i / segs) * 0.24;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x);
    const cx = p.x + perp.x * 5.4;
    const cz = p.z + perp.z * 5.4;
    const cy = Math.max(getZoneTerrainHeight(cx, cz, biome), 0) + 0.18;
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    ties.setMatrixAt(i, dummy.matrix);
  }
  ties.instanceMatrix.needsUpdate = true;
  parent.add(ties);
}

/**
 * Build a complete 10-minute (1,200 x 1,200 m, ~3.0 km loop road) real-Indian-geography zone
 * using 100% REAL .glb trees, foliage, buildings, stalls, towers, gazebos, lamps, fences,
 * benches, signs, rocks, and boats — ZERO primitive Box/Cylinder/Cone buildings or trees!
 */
export async function buildOpenWorldZone({
  zoneId,
  hub,
  terrainPbr,
  roadPbr,
  sunDir: _sunDir,
  lowQuality,
  onProgress,
}) {
  const cfg = getZoneConfig(zoneId);
  const biome = cfg.id;
  if (biome === 'darjeeling') {
    return buildRealDarjeelingZone({ cfg, terrainPbr, roadPbr, lowQuality, onProgress });
  }
  const rng = makeFastRng(cfg.order * 9187 + 42);
  const zoneGroup = new THREE.Group();
  const colliderGrid = new SpatialColliderGrid(24, OPEN_WORLD_HALF_EXTENT);

  onProgress?.(`Shaping ${cfg.name} real-world route (${cfg.subtitle})...`);
  const curves = getZoneRoadCurves(biome);
  zoneGroup.add(buildChunkedOpenWorldTerrain(biome, terrainPbr, lowQuality));
  zoneGroup.add(buildOpenWorldRoadMeshes(biome, curves, roadPbr));

  // Pre-load ALL unique GLB models for this zone in parallel!
  const allSlugs = [
    ...cfg.models.trees,
    ...cfg.models.bushes,
    ...cfg.models.groundPlants,
    ...cfg.models.rocks,
    ...cfg.models.buildings,
    cfg.models.stationHall,
    cfg.models.tower,
    cfg.models.viewpoint,
    ...cfg.models.stalls,
    cfg.models.tent,
    cfg.models.lamp,
    cfg.models.fence,
    cfg.models.bench,
    cfg.models.sign,
    ...cfg.models.boats,
    ...cfg.models.props,
  ].filter(Boolean);
  const uniqueSlugs = [...new Set(allSlugs)];

  onProgress?.(`Loading ${uniqueSlugs.length} real 3D GLB assets for ${cfg.name}...`);
  const loadedParts = {};
  await Promise.all(
    uniqueSlugs.map(async (slug) => {
      loadedParts[slug] = await loadInstancedModelParts(slug, MODEL_HEIGHTS[slug] ?? 2.0);
    })
  );

  // Road distance helper so trees/rocks never spawn on the road surface
  const roadSamples = curves.loop.getSpacedPoints(200).concat(curves.connector.getSpacedPoints(70));
  function isNearRoad(x, z, minClear = 7.2) {
    const rSq = minClear * minClear;
    for (let i = 0; i < roadSamples.length; i += 2) {
      const dx = x - roadSamples[i].x;
      const dz = z - roadSamples[i].z;
      if (dx * dx + dz * dz < rSq) return true;
    }
    return false;
  }

  // Optional authentic Darjeeling railway tracks + overhead prayer flags
  if (cfg.hasRailway) {
    addNarrowGaugeRailway(zoneGroup, curves.loop, biome);
  }
  if (cfg.hasPrayerFlags) {
    addRoadPrayerFlags(zoneGroup, curves.loop, biome);
  }

  // 1) Central Hub Town Square / Chowrasta landmarks (REAL GLB ARCHITECTURE!)
  const stationHallParts = loadedParts[cfg.models.stationHall];
  placeSingleGlb(
    zoneGroup,
    stationHallParts,
    -18,
    Math.max(getZoneTerrainHeight(-18, 22, biome), 0),
    22,
    Math.PI * 0.42,
    1.18
  );
  colliderGrid.addCircle(-18, 22, 6.2);

  const towerParts = loadedParts[cfg.models.tower];
  placeSingleGlb(
    zoneGroup,
    towerParts,
    16,
    Math.max(getZoneTerrainHeight(16, -6, biome), 0),
    -6,
    0,
    1.05
  );
  colliderGrid.addCircle(16, -6, 3.8);

  // 2) Clustered roadside architecture along the winding ~3.0 km road (NO isolated boxes in a field!)
  const buildingPool = cfg.models.buildings
    .map((s) => ({ slug: s, parts: loadedParts[s] }))
    .filter((b) => b.parts);
  const clusterTs = [
    0.02, 0.04, 0.06, 0.14, 0.17, 0.31, 0.34, 0.36, 0.38, 0.4, 0.43, 0.46, 0.62, 0.65, 0.68, 0.78,
    0.82, 0.86, 0.9, 0.94,
  ];
  for (let i = 0; i < clusterTs.length && buildingPool.length > 0; i += 1) {
    const t = clusterTs[i];
    const p = curves.loop.getPoint(t);
    const tan = curves.loop.getTangent(t).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x);
    const side = i % 2 === 0 ? 1 : -1;
    const dist = 12.5 + (i % 3) * 2.2;
    const bx = p.x + perp.x * dist * side;
    const bz = p.z + perp.z * dist * side;
    const by = getZoneTerrainHeight(bx, bz, biome);
    if (by < 0.05 || Math.hypot(bx, bz) < 22) continue;

    const pick = buildingPool[i % buildingPool.length];
    const yaw = Math.atan2(-perp.x * side, -perp.z * side);
    const scale = 0.9 + rng() * 0.25;
    placeSingleGlb(zoneGroup, pick.parts, bx, by, bz, yaw, scale, true);
    colliderGrid.addCircle(bx, bz, 4.8 * scale);
  }

  // 3) Interactive role stations built from REAL GLB Market Stalls, Tent, Gazebo & Sign Posts!
  const placedStations = [];
  const stationVisuals = [];
  const rawStations = hub.stations ?? [];
  for (let i = 0; i < rawStations.length; i += 1) {
    const baseSt = rawStations[i];
    let sx;
    let sz;
    if (i === 0) {
      sx = 0;
      sz = 7;
    } else if (i === rawStations.length - 1) {
      const depPt = curves.connector.getPoint(0.76);
      sx = depPt.x;
      sz = depPt.z;
    } else {
      const t = (i / (rawStations.length - 1)) * 0.9 + 0.05;
      const p = curves.loop.getPoint(t);
      const tan = curves.loop.getTangent(t).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      sx = p.x + -tan.z * 8.2 * side;
      sz = p.z + tan.x * 8.2 * side;
    }
    const sy = Math.max(getZoneTerrainHeight(sx, sz, biome), -0.1);
    const station = { ...baseSt, x: Math.round(sx), z: Math.round(sz) };
    placedStations.push(station);

    const color = new THREE.Color(station.color ?? '#0f6f86');
    // Pick authentic GLB structure per role!
    let stParts = loadedParts[cfg.models.stalls[i % cfg.models.stalls.length]];
    if (station.role === 'health-guard') stParts = loadedParts[cfg.models.tent];
    else if (station.role === 'photographer' || i === rawStations.length - 1)
      stParts = loadedParts[cfg.models.viewpoint];
    else if (station.role === 'leader' || station.role === 'navigator')
      stParts = loadedParts[cfg.models.sign];

    placeSingleGlb(zoneGroup, stParts, station.x, sy, station.z, i * 0.85, 1.05, true);
    zoneGroup.add(
      (() => {
        const s = createContactShadow(2.4, 0.52);
        s.position.set(station.x, sy + 0.05, station.z);
        return s;
      })()
    );

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(station.radius, station.radius + 0.45, 36),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(station.x, sy + 0.12, station.z);
    zoneGroup.add(ring);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 1),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.75,
        roughness: 0.18,
      })
    );
    beacon.position.set(station.x, sy + 5.2, station.z);
    zoneGroup.add(beacon);

    const sign = createTextSprite(station.label, 'rgba(18,28,38,0.9)', '#ffffff');
    sign.position.set(station.x, sy + 6.4, station.z);
    sign.scale.set(5.6, 1.4, 1);
    zoneGroup.add(sign);

    stationVisuals.push({ ring, beacon, station, baseY: sy + 5.2 });
  }

  // 4) North (Next Place) & South (Prev Place) Transition Gates built with real Gazebo + Signs
  const northEnd = curves.connector.getPoint(1);
  const southEnd = curves.connector.getPoint(0);
  const nextCfg = getZoneConfig(cfg.nextZoneId);
  const prevCfg = getZoneConfig(cfg.prevZoneId);

  function addZoneGate(pt, label, targetCfg, accentColor) {
    const gy = Math.max(getZoneTerrainHeight(pt.x, pt.z, biome), 0);
    placeSingleGlb(zoneGroup, loadedParts[cfg.models.viewpoint], pt.x, gy, pt.z, 0, 1.55, true);
    const sprite = createTextSprite(label, 'rgba(15, 23, 34, 0.94)', '#ffe082');
    sprite.position.set(pt.x, gy + 11.4, pt.z);
    sprite.scale.set(10.5, 2.5, 1);
    zoneGroup.add(sprite);

    placedStations.push({
      id: `travel-${targetCfg.id}`,
      role: 'travel',
      targetZoneId: targetCfg.id,
      label: `Road to ${targetCfg.name}`,
      actionLabel: label,
      color: accentColor,
      x: pt.x,
      z: pt.z,
      radius: 6.0,
      cost: 0,
    });
  }
  addZoneGate(northEnd, `NEXT → ${nextCfg.name}`, nextCfg, '#0f766e');
  addZoneGate(southEnd, `← PREV ${prevCfg.name}`, prevCfg, '#4f46e5');

  // 5) Diverse Biome-Specific REAL .GLB Trees (InstancedMesh, randomized Y-rot, tilt, 0.75x-1.35x!)
  const treeSlugs = cfg.models.trees.filter((s) => loadedParts[s]);
  const perTreeTarget = lowQuality ? 48 : 115;
  for (const slug of treeSlugs) {
    const transforms = [];
    for (let i = 0; i < perTreeTarget * 5 && transforms.length < perTreeTarget; i += 1) {
      const x = (rng() - 0.5) * 1080;
      const z = (rng() - 0.5) * 1080;
      if (Math.hypot(x, z) < 34) continue;
      const y = getZoneTerrainHeight(x, z, biome);
      if (y < 0.25 || y > 48) continue;
      if (isNearRoad(x, z, 9.5)) continue;
      if (!colliderGrid.isClear(x, z, 3.0)) continue;

      const scale = 0.75 + rng() * 0.6;
      transforms.push({
        x,
        y: y - 0.12,
        z,
        rotY: rng() * Math.PI * 2,
        tiltX: (rng() - 0.5) * 0.08,
        tiltZ: (rng() - 0.5) * 0.08,
        scale,
      });
      colliderGrid.addCircle(x, z, 0.68 * scale);
    }
    addInstancedModelGroup(zoneGroup, loadedParts[slug], transforms, false);
  }

  // 6) Terraced Tea Garden rows (Darjeeling / Kerala!) using real GLB bushes!
  const bushSlugs = cfg.models.bushes.filter((s) => loadedParts[s]);
  if (cfg.hasTeaTerraces && bushSlugs.length > 0) {
    const teaTransforms = [];
    for (let row = 0; row < 12; row += 1) {
      for (let col = 0; col < 18; col += 1) {
        const tx = 85 + col * 7.5 + Math.sin(row * 0.6) * 4;
        const tz = 45 + row * 9.0;
        const ty = getZoneTerrainHeight(tx, tz, biome);
        if (ty < 0.2 || isNearRoad(tx, tz, 6.5)) continue;
        teaTransforms.push({
          x: tx,
          y: ty - 0.05,
          z: tz,
          rotY: rng() * Math.PI * 2,
          sx: 1.55,
          sy: 0.95 + rng() * 0.2,
          sz: 1.15,
        });
      }
    }
    addInstancedModelGroup(zoneGroup, loadedParts[bushSlugs[0]], teaTransforms, false);
  }

  // 7) Natural bushes, ferns, grass & Poly Haven boulders across meadows & slopes
  for (const slug of [...bushSlugs, ...cfg.models.groundPlants]) {
    const parts = loadedParts[slug];
    if (!parts) continue;
    const target = lowQuality ? 55 : 140;
    const transforms = [];
    for (let i = 0; i < target * 3 && transforms.length < target; i += 1) {
      const rp = curves.loop.getPoint(rng());
      const off = 6.0 + rng() * 52;
      const ang = rng() * Math.PI * 2;
      const x = rp.x + Math.cos(ang) * off;
      const z = rp.z + Math.sin(ang) * off;
      const y = getZoneTerrainHeight(x, z, biome);
      if (y < 0.05 || isNearRoad(x, z, 4.8)) continue;
      transforms.push({ x, y, z, rotY: rng() * Math.PI * 2, scale: 0.75 + rng() * 0.7 });
    }
    addInstancedModelGroup(zoneGroup, parts, transforms, false);
  }

  for (const slug of cfg.models.rocks) {
    const parts = loadedParts[slug];
    if (!parts) continue;
    const target = lowQuality ? 24 : 58;
    const transforms = [];
    for (let i = 0; i < target * 3 && transforms.length < target; i += 1) {
      const x = (rng() - 0.5) * 980;
      const z = (rng() - 0.5) * 980;
      if (Math.hypot(x, z) < 28 || isNearRoad(x, z, 8.0)) continue;
      const y = getZoneTerrainHeight(x, z, biome);
      if (y < -0.2) continue;
      const scale = 0.75 + rng() * 1.1;
      transforms.push({ x, y: y - 0.15, z, rotY: rng() * Math.PI * 2, scale });
      if (slug === 'boulder_01' || slug === 'rock_07') colliderGrid.addCircle(x, z, 1.3 * scale);
    }
    addInstancedModelGroup(zoneGroup, parts, transforms, !lowQuality && slug === 'boulder_01');
  }

  // 8) Road furniture: REAL GLB street lamps (+ volumetric cones), guardrails/fences, benches & signs
  const lampTransforms = [];
  const lampCount = 52;
  for (let i = 0; i < lampCount; i += 1) {
    const t = i / lampCount;
    const p = curves.loop.getPoint(t);
    const tan = curves.loop.getTangent(t).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const lx = p.x + -tan.z * 4.8 * side;
    const lz = p.z + tan.x * 4.8 * side;
    const ly = Math.max(getZoneTerrainHeight(lx, lz, biome), -0.1);
    lampTransforms.push({ x: lx, y: ly, z: lz, rotY: Math.atan2(tan.x, tan.z), scale: 1 });
    if (!lowQuality && i % 3 === 0) {
      const cone = createLampLightCone(0xffdc8a);
      cone.position.set(lx, ly + 2.6, lz);
      zoneGroup.add(cone);
    }
  }
  addInstancedModelGroup(zoneGroup, loadedParts[cfg.models.lamp], lampTransforms, false);

  // Guardrail fences along scenic hillside bends
  const fenceParts = loadedParts[cfg.models.fence];
  if (fenceParts) {
    const fenceTransforms = [];
    for (let i = 0; i < 64; i += 1) {
      const t = i / 64;
      const p = curves.loop.getPoint(t);
      const tan = curves.loop.getTangent(t).normalize();
      const side = 1;
      const fx = p.x + -tan.z * 4.5 * side;
      const fz = p.z + tan.x * 4.5 * side;
      const fy = Math.max(getZoneTerrainHeight(fx, fz, biome), -0.1);
      fenceTransforms.push({ x: fx, y: fy, z: fz, rotY: Math.atan2(tan.x, tan.z), scale: 1.35 });
    }
    addInstancedModelGroup(zoneGroup, fenceParts, fenceTransforms, false);
  }

  // Benches, crates, lanterns, fire pits around stations
  const benchParts = loadedParts[cfg.models.bench];
  if (benchParts) {
    const bTransforms = [];
    for (let i = 0; i < placedStations.length; i += 1) {
      const st = placedStations[i];
      if (st.role === 'travel') continue;
      const bx = st.x + Math.cos(i * 1.4) * 5.2;
      const bz = st.z + Math.sin(i * 1.4) * 5.2;
      bTransforms.push({
        x: bx,
        y: Math.max(getZoneTerrainHeight(bx, bz, biome), 0),
        z: bz,
        rotY: i * 1.4 + Math.PI / 2,
        scale: 1,
      });
    }
    addInstancedModelGroup(zoneGroup, benchParts, bTransforms, false);
  }

  for (const slug of cfg.models.props) {
    const parts = loadedParts[slug];
    if (!parts) continue;
    const transforms = [];
    for (let i = 0; i < placedStations.length; i += 1) {
      const st = placedStations[i];
      if (st.role === 'travel') continue;
      const ox = st.x + Math.cos(i * 2.1 + 0.7) * 4.4;
      const oz = st.z + Math.sin(i * 2.1 + 0.7) * 4.4;
      transforms.push({
        x: ox,
        y: Math.max(getZoneTerrainHeight(ox, oz, biome), 0),
        z: oz,
        rotY: i * 1.1,
        scale: 1,
      });
    }
    addInstancedModelGroup(zoneGroup, parts, transforms, false);
  }

  // 9) Floating boats & sailboats in Goa ocean, Kerala backwaters & Kashmir Dal Lake!
  if (cfg.water && cfg.models.boats.length > 0) {
    for (let i = 0; i < 12; i += 1) {
      const bSlug = cfg.models.boats[i % cfg.models.boats.length];
      const bx = -240 + i * 44 + (rng() - 0.5) * 18;
      const bz = biome === 'goa' ? -295 - rng() * 110 : -245 - rng() * 90;
      placeSingleGlb(
        zoneGroup,
        loadedParts[bSlug],
        bx,
        cfg.water.y - 0.1,
        bz,
        rng() * Math.PI * 2,
        1.25 + rng() * 0.45,
        false
      );
    }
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

/**
 * Dedicated REAL-WORLD DARJEELING zone builder matching Google Maps / OSM geography:
 * Ghum Station -> Batasia Loop (spiral railway!) -> Happy Valley Tea Garden (terraced slopes!)
 * -> Mall Road / Chowrasta -> Peace Pagoda -> HMI & Zoo -> Lepchajagat dense forest
 * -> Rock Garden (steep hairpins + waterfall!) -> Tiger Hill Summit (Kanchenjunga snow peaks!).
 */
async function buildRealDarjeelingZone({ cfg, terrainPbr, roadPbr, lowQuality, onProgress }) {
  const rng = makeFastRng(1835 + 42);
  const zoneGroup = new THREE.Group();
  const colliderGrid = new SpatialColliderGrid(24, OPEN_WORLD_HALF_EXTENT);
  const getH = getDarjeelingRealHeight;

  onProgress?.('Building real-world Darjeeling elevation & Kanchenjunga peaks...');
  const djCurves = getDarjeelingRoadCurves();

  // 3x3 chunked 1,200x1,200 m real-world Darjeeling terrain mesh
  const chunkSize = 400;
  const segsPerChunk = lowQuality ? 40 : 64;
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: terrainPbr.map,
    normalMap: terrainPbr.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: terrainPbr.roughnessMap,
    aoMap: terrainPbr.aoMap,
    aoMapIntensity: 0.72,
    roughness: 0.94,
    metalness: 0.02,
  });
  const grassCol = new THREE.Color('#6f9f63');
  const teaCol = new THREE.Color('#478f46');
  const forestCol = new THREE.Color('#345e3d');
  const rockCol = new THREE.Color('#6e767d');
  const snowCol = new THREE.Color('#f4f8fc');
  const tmp = new THREE.Color();

  for (let gx = -1; gx <= 1; gx += 1) {
    for (let gz = -1; gz <= 1; gz += 1) {
      const geo = new THREE.PlaneGeometry(chunkSize, chunkSize, segsPerChunk, segsPerChunk);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const uvs = geo.attributes.uv;
      const colors = new Float32Array(pos.count * 3);
      const ox = gx * chunkSize;
      const oz = gz * chunkSize;

      for (let i = 0; i < pos.count; i += 1) {
        const wx = pos.getX(i) + ox;
        const wz = pos.getZ(i) + oz;
        const wy = getH(wx, wz);
        pos.setY(i, wy);
        uvs.setXY(i, wx / 24, wz / 24);

        const teaDist = Math.hypot(wx - 220, wz - 80);
        const forestDist = Math.hypot(wx + 360, wz - 120);
        if (wy > 68) {
          tmp.copy(rockCol).lerp(snowCol, Math.min(1, (wy - 68) / 24));
        } else if (teaDist < 125) {
          tmp.copy(teaCol).lerp(grassCol, 0.25);
        } else if (forestDist < 150) {
          tmp.copy(forestCol);
        } else if (wy < -6) {
          tmp.copy(rockCol).lerp(forestCol, 0.35);
        } else {
          tmp.copy(grassCol).lerp(forestCol, Math.max(0, Math.min(1, (wy - 18) / 48)));
        }
        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      const chunk = new THREE.Mesh(geo, terrainMat);
      chunk.position.set(ox, 0, oz);
      chunk.receiveShadow = true;
      zoneGroup.add(chunk);
    }
  }

  // Real asphalt mountain road ribbons connecting all 10 Darjeeling landmarks!
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadPbr.map,
    normalMap: roadPbr.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: roadPbr.roughnessMap,
    aoMap: roadPbr.aoMap,
    aoMapIntensity: 0.85,
    roughness: 0.9,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const allRoadCurves = [djCurves.mainHillCart, djCurves.teaLoop, djCurves.westForestLoop];
  const roadSamples = [];

  for (const curve of allRoadCurves) {
    const segs = 160;
    const width = 7.4;
    const pos = [];
    const uvs = [];
    const idx = [];
    const len = curve.getLength();
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const perp = new THREE.Vector3(-tan.z, 0, tan.x);
      roadSamples.push(p);

      const left = p.clone().addScaledVector(perp, width / 2);
      const right = p.clone().addScaledVector(perp, -width / 2);
      const maxY = Math.max(getH(left.x, left.z), getH(right.x, right.z));
      left.y = maxY + 0.22;
      right.y = maxY + 0.22;
      pos.push(left.x, left.y, left.z, right.x, right.y, right.z);
      uvs.push(0, (t * len) / 8, 1, (t * len) / 8);
      if (i < segs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(idx);
    rGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(rGeo, roadMat);
    roadMesh.receiveShadow = true;
    zoneGroup.add(roadMesh);
  }

  function isNearRoad(x, z, clear = 8.2) {
    const r2 = clear * clear;
    for (let i = 0; i < roadSamples.length; i += 2) {
      const dx = x - roadSamples[i].x;
      const dz = z - roadSamples[i].z;
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  }

  // Iconic Darjeeling physical geography features!
  buildBatasiaSpiralLoop(zoneGroup);
  buildKanchenjungaRange(zoneGroup);
  const waterfallFx = buildRockGardenWaterfall(zoneGroup);
  addRoadPrayerFlags(zoneGroup, djCurves.mainHillCart, 'darjeeling', [0.08, 0.34, 0.56, 0.85]);

  // Pre-load ALL Darjeeling GLB models in parallel!
  const allSlugs = [
    ...cfg.models.trees,
    ...cfg.models.bushes,
    ...cfg.models.groundPlants,
    ...cfg.models.rocks,
    ...cfg.models.buildings,
    cfg.models.stationHall,
    cfg.models.tower,
    cfg.models.viewpoint,
    ...cfg.models.stalls,
    cfg.models.tent,
    cfg.models.lamp,
    cfg.models.fence,
    cfg.models.bench,
    cfg.models.sign,
    ...cfg.models.props,
  ].filter(Boolean);
  const uniqueSlugs = [...new Set(allSlugs)];
  onProgress?.(`Loading ${uniqueSlugs.length} real Darjeeling GLB assets...`);
  const loadedParts = {};
  await Promise.all(
    uniqueSlugs.map(async (slug) => {
      loadedParts[slug] = await loadInstancedModelParts(slug, MODEL_HEIGHTS[slug] ?? 2.0);
    })
  );

  // Place real Darjeeling landmark buildings & 10 interactive stations!
  const placedStations = [];
  const stationVisuals = [];

  for (let i = 0; i < DARJEELING_LANDMARKS.length; i += 1) {
    const lm = DARJEELING_LANDMARKS[i];
    const sy = getH(lm.x, lm.z);
    const station = {
      id: lm.id,
      role: lm.role,
      label: lm.name,
      actionLabel: lm.actionLabel,
      color: lm.color,
      x: lm.x,
      z: lm.z,
      radius: 4.2,
      cost: lm.cost,
      scamChance: lm.scamChance,
      isRentalHub: lm.isRentalHub,
    };
    placedStations.push(station);

    // Authentic GLB structure per iconic Darjeeling landmark!
    let mainSlug = cfg.models.stalls[i % cfg.models.stalls.length];
    if (lm.id === 'ghum-station') mainSlug = cfg.models.stationHall;
    else if (lm.id === 'batasia-loop' || lm.id === 'tiger-hill' || lm.id === 'rock-garden')
      mainSlug = cfg.models.viewpoint;
    else if (lm.id === 'peace-pagoda') mainSlug = cfg.models.tower;
    else if (lm.id === 'mall-road') mainSlug = 'buildings/wide_2story';
    else if (lm.id === 'hmi-zoo') mainSlug = 'buildings/balcony_3story';
    else if (lm.id === 'lepchajagat') mainSlug = 'buildings/cottage_2';

    placeSingleGlb(
      zoneGroup,
      loadedParts[mainSlug],
      lm.x - 9,
      getH(lm.x - 9, lm.z),
      lm.z,
      0.25,
      1.15
    );
    colliderGrid.addCircle(lm.x - 9, lm.z, 5.2);

    const color = new THREE.Color(lm.color);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.0, 36),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lm.x, sy + 0.3, lm.z);
    zoneGroup.add(ring);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5, 1),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.8,
        roughness: 0.18,
      })
    );
    beacon.position.set(lm.x, sy + 5.8, lm.z);
    zoneGroup.add(beacon);

    const sign = createTextSprite(lm.name, 'rgba(18,28,38,0.92)', '#ffe082');
    sign.position.set(lm.x, sy + 7.2, lm.z);
    sign.scale.set(7.4, 1.85, 1);
    zoneGroup.add(sign);

    stationVisuals.push({ ring, beacon, station, baseY: sy + 5.8 });
  }

  // Bustling Mall Road / Chowrasta town cluster + Happy Valley Tea Factory building!
  const buildingPool = cfg.models.buildings.map((s) => loadedParts[s]).filter(Boolean);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const d = i < 8 ? 22 : 42;
    const bx = Math.cos(a) * d;
    const bz = Math.sin(a) * d;
    if (isNearRoad(bx, bz, 8.5)) continue;
    placeSingleGlb(
      zoneGroup,
      buildingPool[i % buildingPool.length],
      bx,
      getH(bx, bz),
      bz,
      a + Math.PI,
      0.95 + rng() * 0.2
    );
    colliderGrid.addCircle(bx, bz, 5.0);
  }
  // Tea Factory building at Happy Valley restricted interior (256, 102)
  placeSingleGlb(
    zoneGroup,
    loadedParts['buildings/wide_2story'],
    256,
    getH(256, 102),
    102,
    0.5,
    1.45
  );
  colliderGrid.addCircle(256, 102, 6.2);

  // Clustered Ghum Station & Lepchajagat wooden homestays
  for (const [hx, hz, s] of [
    [-22, 345, 1.05],
    [22, 350, 1.0],
    [-345, 100, 1.05],
    [-380, 138, 0.95],
    [-330, 152, 1.1],
  ]) {
    placeSingleGlb(
      zoneGroup,
      buildingPool[Math.floor(rng() * buildingPool.length)],
      hx,
      getH(hx, hz),
      hz,
      rng() * 3,
      s
    );
    colliderGrid.addCircle(hx, hz, 4.6);
  }

  // Happy Valley Stepped Terraced Tea Plantation rows (dense green bush terraces!)
  const bushParts = loadedParts['nature/bush_1'];
  if (bushParts) {
    const teaTransforms = [];
    for (let row = 0; row < 16; row += 1) {
      for (let col = 0; col < 22; col += 1) {
        const tx = 140 + col * 7.2 + Math.sin(row * 0.5) * 4;
        const tz = 18 + row * 8.4;
        if (isNearRoad(tx, tz, 6.8) || Math.hypot(tx - 256, tz - 102) < 18) continue;
        teaTransforms.push({
          x: tx,
          y: getH(tx, tz) - 0.05,
          z: tz,
          rotY: rng() * Math.PI * 2,
          sx: 1.65,
          sy: 0.95 + rng() * 0.2,
          sz: 1.25,
        });
      }
    }
    addInstancedModelGroup(zoneGroup, bushParts, teaTransforms, false);
  }

  // Dense misty pine/oak forest around Lepchajagat (-360, 120) & Himalayan slopes!
  const treeSlugs = cfg.models.trees.filter((s) => loadedParts[s]);
  const perTree = lowQuality ? 55 : 130;
  for (const slug of treeSlugs) {
    const transforms = [];
    for (let i = 0; i < perTree * 5 && transforms.length < perTree; i += 1) {
      const biasForest = i % 3 === 0;
      const x = biasForest ? -360 + (rng() - 0.5) * 280 : (rng() - 0.5) * 1020;
      const z = biasForest ? 120 + (rng() - 0.5) * 280 : (rng() - 0.5) * 1020;
      // Keep Mall Road plaza & Happy Valley tea plantation open!
      if (Math.hypot(x, z) < 38 || Math.hypot(x - 220, z - 80) < 95) continue;
      if (isNearRoad(x, z, 9.2) || !colliderGrid.isClear(x, z, 2.8)) continue;
      const scale = 0.78 + rng() * 0.65;
      transforms.push({
        x,
        y: getH(x, z) - 0.15,
        z,
        rotY: rng() * Math.PI * 2,
        tiltX: (rng() - 0.5) * 0.08,
        tiltZ: (rng() - 0.5) * 0.08,
        scale,
      });
      colliderGrid.addCircle(x, z, 0.72 * scale);
    }
    addInstancedModelGroup(zoneGroup, loadedParts[slug], transforms, false);
  }

  // Real street lamps + volumetric warm glow cones along Hill Cart Road!
  const lampTransforms = [];
  for (let i = 0; i < 42; i += 1) {
    const p = djCurves.mainHillCart.getPoint(i / 42);
    const tan = djCurves.mainHillCart.getTangent(i / 42).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const lx = p.x + -tan.z * 5.0 * side;
    const lz = p.z + tan.x * 5.0 * side;
    const ly = getH(lx, lz);
    lampTransforms.push({ x: lx, y: ly, z: lz, rotY: Math.atan2(tan.x, tan.z), scale: 1 });
    if (!lowQuality && i % 3 === 0) {
      const cone = createLampLightCone(0xffdc8a);
      cone.position.set(lx, ly + 2.6, lz);
      zoneGroup.add(cone);
    }
  }
  addInstancedModelGroup(zoneGroup, loadedParts[cfg.models.lamp], lampTransforms, false);

  // Scanned boulders, rocks, ferns & grass
  for (const slug of ['boulder_01', 'rock_07', 'fern_02', 'grass_medium_01']) {
    const parts = loadedParts[slug];
    if (!parts) continue;
    const target = lowQuality ? 25 : 65;
    const transforms = [];
    for (let i = 0; i < target * 3 && transforms.length < target; i += 1) {
      const rp = roadSamples[Math.floor(rng() * roadSamples.length)];
      const off = 9 + rng() * 38;
      const a = rng() * Math.PI * 2;
      const x = rp.x + Math.cos(a) * off;
      const z = rp.z + Math.sin(a) * off;
      if (isNearRoad(x, z, 7.5)) continue;
      const scale = 0.75 + rng() * 0.9;
      transforms.push({ x, y: getH(x, z) - 0.1, z, rotY: rng() * 6.28, scale });
      if (slug === 'boulder_01') colliderGrid.addCircle(x, z, 1.4 * scale);
    }
    addInstancedModelGroup(zoneGroup, parts, transforms, false);
  }

  // Drivable vehicles spawned at Ghum Station (personal!), Batasia Loop & Mall Road!
  const vehicles = [];
  for (const [type, vx, vz, vyaw, owned] of [
    ['bike', 6, 354, Math.PI, true],
    ['suv', -7, 352, Math.PI, true],
    ['bike', 48, 206, Math.PI * 0.85, false],
    ['suv', 12, -12, Math.PI, false],
  ]) {
    const built = buildDrivableVehicle(type);
    const vy = getH(vx, vz);
    built.group.position.set(vx, vy, vz);
    built.group.rotation.y = vyaw;
    zoneGroup.add(built.group);
    vehicles.push({
      id: `${type}-${vx}-${vz}`,
      type,
      mesh: built.group,
      controller: built,
      spec: built.spec,
      state: {
        x: vx,
        y: vy,
        z: vz,
        yaw: vyaw,
        speed: 0,
        pitch: 0,
        owned,
        drifting: false,
        collided: false,
        accelDelta: 0,
      },
    });
  }

  // Restricted Danger Zone rings & signs (Military Reserve, Tea Factory Interior, Rock Garden Cliff!)
  buildRestrictedZoneVisuals(zoneGroup, getH, DARJEELING_RESTRICTED_ZONES);

  // Also add transition gate to Goa beyond Tiger Hill!
  placedStations.push({
    id: 'travel-goa',
    role: 'travel',
    targetZoneId: 'goa',
    label: 'Highway to Goa',
    actionLabel: 'NEXT → Goa',
    color: '#0f766e',
    x: 0,
    z: -368,
    radius: 6.5,
    cost: 0,
  });

  return {
    zoneId: 'darjeeling',
    config: cfg,
    group: zoneGroup,
    curves: {
      loop: djCurves.mainHillCart,
      connector: djCurves.westForestLoop,
      teaLoop: djCurves.teaLoop,
    },
    loopLength: djCurves.totalLength,
    colliderGrid,
    stations: placedStations,
    stationVisuals,
    vehicles,
    restrictedZones: DARJEELING_RESTRICTED_ZONES,
    spawn: { x: 0, z: 360, yaw: Math.PI },
    waterfallFx,
    getHeight: getH,
  };
}
