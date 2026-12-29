import * as THREE from 'three';
import { OPEN_WORLD_HALF_EXTENT } from './zones/zoneConfig.js';

/**
 * Deterministic biome-specific 1,200x1,200 m heightmap function.
 * Keeps the central plaza readable, gently grades the ~3.2 km scenic loop road corridor,
 * and sweeps up into dramatic natural mountain ridges or ocean horizons at the borders.
 * @param {number} x
 * @param {number} z
 * @param {string} biome
 * @returns {number}
 */
export function getZoneTerrainHeight(x, z, biome = 'darjeeling') {
  const dist = Math.hypot(x, z);
  const flatPlaza = 34;
  const blend = Math.max(0, Math.min(1, (dist - flatPlaza) / 85));
  const smoothBlend = blend * blend * (3 - 2 * blend);

  if (biome === 'goa') {
    // Ocean shoreline running along the north edge (z < -260)
    if (z < -240) {
      return -Math.min(7.5, (-240 - z) * 0.09);
    }
    const dunes =
      Math.sin(x * 0.011) * Math.cos(z * 0.012) * 5.2 +
      Math.sin(x * 0.028 + 1.1) * Math.sin(z * 0.024) * 1.8;
    const southHills = Math.max(0, (z - 220) * 0.14);
    const sideRim = Math.max(0, (Math.abs(x) - 430) * 0.18);
    return dunes * smoothBlend + southHills + sideRim;
  }

  if (biome === 'kerala') {
    // Winding emerald backwater basin to the north & east with lush paddy mounds
    const canal = Math.sin(x * 0.0085 + 0.6) * 110;
    const distToCanal = Math.abs(z + 290 - canal * 0.35);
    if (distToCanal < 68 && dist > 120) {
      return -3.2 * (1 - distToCanal / 68);
    }
    const mound =
      Math.sin(x * 0.012) * Math.sin(z * 0.011) * 4.4 + Math.cos(x * 0.03 + z * 0.022) * 1.6;
    const eastGhats = Math.max(0, (x - 420) * 0.22);
    const westRim = Math.max(0, (-x - 450) * 0.16);
    return mound * smoothBlend + eastGhats + westRim;
  }

  if (biome === 'kashmir') {
    // Dal Lake amphitheatre in the northern quadrant ringed by snowy Himalayan peaks
    const lakeDist = Math.hypot(x * 0.85, (z + 275) * 1.15);
    if (lakeDist < 175 && dist > 90) {
      const t = 1 - lakeDist / 175;
      return -3.4 * t * t;
    }
    const valley =
      Math.sin(x * 0.009) * Math.cos(z * 0.0085) * 10.5 +
      Math.sin(x * 0.024 + 0.8) * Math.sin(z * 0.022 + 1.2) * 3.8;
    const rim = Math.max(0, (dist - 405) * 0.38);
    const peaks =
      dist > 390
        ? (Math.sin(Math.atan2(z, x) * 9 + dist * 0.015) * 0.5 + 0.5) *
          Math.min(72, (dist - 390) * 0.32)
        : 0;
    return valley * smoothBlend + rim + peaks;
  }

  // Mountain hill stations (Darjeeling, Himachal, Arunachal):
  // dramatic rolling ridges, terraced tea/pine slopes & towering horizon peaks!
  const freqScale = biome === 'arunachal' ? 0.0085 : 0.0105;
  const ampScale = biome === 'himachal' ? 1.22 : biome === 'arunachal' ? 1.3 : 1.0;
  const rolling =
    (Math.sin(x * freqScale) * Math.cos(z * freqScale * 0.94) * 13.5 +
      Math.sin(x * 0.024 + 1.3) * Math.sin(z * 0.021 + 0.7) * 5.2 +
      Math.cos(x * 0.048 - z * 0.042) * 1.4) *
    ampScale;

  // Keep north-south highway corridor gently graded for pleasant traversal
  const nsCorridor = Math.exp(-(x * x) / (2 * 26 * 26));
  const gradedRolling = rolling * (1 - nsCorridor * 0.45);

  const rimLift = Math.max(0, (dist - 420) * 0.34);
  const ridgeWave =
    dist > 410
      ? Math.sin(Math.atan2(z, x) * 8 + dist * 0.012) * Math.min(54, (dist - 410) * 0.28)
      : 0;

  return gradedRolling * smoothBlend + rimLift + ridgeWave * 0.42;
}

/**
 * Compute surface normal at (x, z) via central finite differences for slope blending & placement.
 * @param {number} x
 * @param {number} z
 * @param {string} biome
 * @returns {THREE.Vector3}
 */
export function getZoneTerrainNormal(x, z, biome) {
  const e = 1.5;
  const hL = getZoneTerrainHeight(x - e, z, biome);
  const hR = getZoneTerrainHeight(x + e, z, biome);
  const hD = getZoneTerrainHeight(x, z - e, biome);
  const hU = getZoneTerrainHeight(x, z + e, biome);
  return new THREE.Vector3(hL - hR, 2 * e, hD - hU).normalize();
}

/**
 * Generate the ~3.2 km winding loop road curve for a 10-minute exploration journey,
 * plus the North-South connector spine to the next & previous place transition gates!
 * @param {string} biome
 * @returns {{ loop: THREE.CatmullRomCurve3, connector: THREE.CatmullRomCurve3, loopLength: number }}
 */
export function getZoneRoadCurves(biome) {
  const warp = biome === 'goa' ? 35 : biome === 'kerala' ? -45 : biome === 'kashmir' ? 28 : 0;

  const loopPts = [
    new THREE.Vector3(0, 0, 18),
    new THREE.Vector3(165, 0, 85 + warp * 0.3),
    new THREE.Vector3(345, 0, 165),
    new THREE.Vector3(415, 0, -45),
    new THREE.Vector3(330 + warp, 0, -245),
    new THREE.Vector3(120, 0, -185),
    new THREE.Vector3(0, 0, -35),
    new THREE.Vector3(-175, 0, -145),
    new THREE.Vector3(-365, 0, -205 + warp * 0.25),
    new THREE.Vector3(-420, 0, 45),
    new THREE.Vector3(-310, 0, 265),
    new THREE.Vector3(-145, 0, 345),
    new THREE.Vector3(85, 0, 325),
    new THREE.Vector3(165, 0, 205),
    new THREE.Vector3(0, 0, 18),
  ];

  // Adjust loop points to avoid deep water in coastal/lake zones
  if (biome === 'goa') {
    for (const p of loopPts) {
      if (p.z < -200) p.z = -185;
    }
  } else if (biome === 'kashmir') {
    for (const p of loopPts) {
      const ld = Math.hypot(p.x * 0.85, (p.z + 275) * 1.15);
      if (ld < 185) {
        p.z = -75;
      }
    }
  }

  const loop = new THREE.CatmullRomCurve3(loopPts, true, 'catmullrom', 0.45);
  const connector = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0, OPEN_WORLD_HALF_EXTENT - 45),
      new THREE.Vector3(18, 0, 320),
      new THREE.Vector3(0, 0, 18),
      new THREE.Vector3(-16, 0, -240),
      new THREE.Vector3(0, 0, -(OPEN_WORLD_HALF_EXTENT - 45)),
    ],
    false
  );

  // Pull coastal north gate safely onto dry pier/land
  if (biome === 'goa') {
    connector.points[4].set(0, 0, -210);
  } else if (biome === 'kashmir') {
    connector.points[4].set(0, 0, -82);
  }

  return { loop, connector, loopLength: Math.round(loop.getLength()) };
}

/**
 * Build a 3x3 chunked 1,200x1,200 m PBR terrain grid with frustum culling,
 * vertex slope/altitude blending, and real Poly Haven albedo/normal/roughness/AO maps!
 * @param {string} biome
 * @param {{ map: THREE.Texture, normalMap: THREE.Texture, roughnessMap: THREE.Texture, aoMap: THREE.Texture }} pbr
 * @param {boolean} [lowQuality=false]
 * @returns {THREE.Group}
 */
export function buildChunkedOpenWorldTerrain(biome, pbr, lowQuality = false) {
  const group = new THREE.Group();
  const chunkSize = 400; // 3 x 400 = 1,200 m
  const segsPerChunk = lowQuality ? 36 : 56;

  const lowCol = new THREE.Color(
    biome === 'goa'
      ? '#f0d8a8'
      : biome === 'kerala'
        ? '#5b9664'
        : biome === 'kashmir'
          ? '#e8f0f6'
          : '#7fa872'
  );
  const midCol = new THREE.Color(
    biome === 'goa'
      ? '#6e9e63'
      : biome === 'kashmir' || biome === 'himachal'
        ? '#648069'
        : '#4b784e'
  );
  const rockCol = new THREE.Color('#707980');
  const snowCol = new THREE.Color('#f6f9fc');
  const tmp = new THREE.Color();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: pbr.roughnessMap,
    aoMap: pbr.aoMap,
    aoMapIntensity: 0.72,
    roughness: biome === 'kashmir' ? 0.78 : 0.94,
    metalness: 0.02,
  });

  // 3x3 chunk grid covering [-600..+600] x [-600..+600]
  for (let gx = -1; gx <= 1; gx += 1) {
    for (let gz = -1; gz <= 1; gz += 1) {
      const geo = new THREE.PlaneGeometry(chunkSize, chunkSize, segsPerChunk, segsPerChunk);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position;
      const uvs = geo.attributes.uv;
      const colors = new Float32Array(pos.count * 3);
      const offsetX = gx * chunkSize;
      const offsetZ = gz * chunkSize;

      for (let i = 0; i < pos.count; i += 1) {
        const wx = pos.getX(i) + offsetX;
        const wz = pos.getZ(i) + offsetZ;
        const wy = getZoneTerrainHeight(wx, wz, biome);
        pos.setY(i, wy);
        // Continuous world-space UV tiling so chunks meet seamlessly with zero seam!
        uvs.setXY(i, wx / 24, wz / 24);

        const norm = getZoneTerrainNormal(wx, wz, biome);
        const slope = 1 - Math.max(0, norm.y);

        if (biome === 'goa') {
          const grassBlend = Math.max(0, Math.min(1, (wz + 120) / 260));
          tmp.copy(lowCol).lerp(midCol, grassBlend * 0.55);
          if (slope > 0.25) tmp.lerp(rockCol, Math.min(1, (slope - 0.25) * 2.5));
        } else if (wy > 38) {
          tmp.copy(rockCol).lerp(snowCol, Math.min(1, (wy - 38) / 20));
        } else if (wy > 18 || slope > 0.3) {
          const rockMix = Math.max(Math.min(1, (wy - 18) / 22), Math.min(1, (slope - 0.3) * 3));
          tmp.copy(midCol).lerp(rockCol, Math.max(0, rockMix));
        } else {
          tmp.copy(lowCol).lerp(midCol, Math.max(0, Math.min(1, wy / 18)));
        }

        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();

      const chunk = new THREE.Mesh(geo, mat);
      chunk.position.set(offsetX, 0, offsetZ);
      chunk.receiveShadow = true;
      chunk.frustumCulled = true;
      group.add(chunk);
    }
  }

  return group;
}

/**
 * Build draped PBR road ribbons along the ~3.2 km loop and North-South connector spine.
 * @param {string} biome
 * @param {{ loop: THREE.CatmullRomCurve3, connector: THREE.CatmullRomCurve3 }} curves
 * @param {{ map: THREE.Texture, normalMap: THREE.Texture, roughnessMap: THREE.Texture, aoMap: THREE.Texture }} roadPbr
 * @returns {THREE.Group}
 */
export function buildOpenWorldRoadMeshes(biome, curves, roadPbr) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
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

  function makeRibbon(curve, width, segments) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const totalLen = curve.getLength();

    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const p = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const perp = new THREE.Vector3(-tangent.z, 0, tangent.x);

      const left = p.clone().addScaledVector(perp, width / 2);
      const right = p.clone().addScaledVector(perp, -width / 2);
      const ly = getZoneTerrainHeight(left.x, left.z, biome);
      const ry = getZoneTerrainHeight(right.x, right.z, biome);
      const maxY = Math.max(ly, ry);
      left.y = Math.max(maxY, -0.2) + 0.14;
      right.y = Math.max(maxY, -0.2) + 0.14;

      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      const vCoord = (t * totalLen) / 8;
      uvs.push(0, vCoord, 1, vCoord);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  group.add(makeRibbon(curves.loop, 7.2, 260));
  group.add(makeRibbon(curves.connector, 6.8, 120));
  return group;
}
