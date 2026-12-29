import * as THREE from 'three';

/**
 * Compute smooth continuous terrain height for a HUGE scenic valley
 * while keeping the central playable plaza gently terraced and readable.
 * Shared by terrain mesh, trees, buildings, avatars, and camera!
 * @param {number} x
 * @param {number} z
 * @param {string} biome
 * @returns {number}
 */
export function getTerrainHeight(x, z, biome = 'darjeeling') {
  const dist = Math.hypot(x, z);
  const flatRadius = 26;
  const blend = Math.max(0, Math.min(1, (dist - flatRadius) / 48));
  const smoothBlend = blend * blend * (3 - 2 * blend);

  if (biome === 'goa') {
    // Gentle beach dunes + coastal slope toward the northern ocean (-Z)
    if (z < -42) {
      return -Math.min(2.6, (-42 - z) * 0.08);
    }
    const dune = Math.sin(x * 0.05) * Math.cos(z * 0.045) * 1.8;
    return dune * smoothBlend * 0.7;
  }

  if (biome === 'kerala') {
    // Lush soft paddy banks rising gently around the backwater basin
    const bank = Math.sin(x * 0.045) * Math.sin(z * 0.04) * 2.2;
    return bank * smoothBlend;
  }

  // Himalayan & hill stations (Darjeeling, Himachal, Arunachal, Kashmir):
  // dramatic rolling valley hills rising smoothly toward the horizon!
  const rolling =
    Math.sin(x * 0.032) * Math.cos(z * 0.03) * 5.2 +
    Math.sin(x * 0.075 + 1.4) * Math.sin(z * 0.068 + 0.7) * 2.1;

  const rimLift = Math.max(0, (dist - 58) * 0.24);
  const ridgeWave =
    dist > 60 ? Math.sin(Math.atan2(z, x) * 7 + dist * 0.04) * Math.min(18, (dist - 60) * 0.14) : 0;

  return rolling * smoothBlend + rimLift + ridgeWave * 0.35;
}

/**
 * Build a huge, smoothly subdivided 340x340 m terrain mesh with vertex color
 * blending (plaza green -> hillside moss -> rocky ridge -> snow caps!).
 * @param {string} biome
 * @param {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }} pbr
 * @returns {THREE.Mesh}
 */
export function buildBigTerrainMesh(biome, pbr) {
  const size = 340;
  const segments = 96;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const lowCol = new THREE.Color(
    biome === 'goa'
      ? '#edd49c'
      : biome === 'kerala'
        ? '#559664'
        : biome === 'kashmir'
          ? '#dce8f2'
          : '#78aa74'
  );
  const midCol = new THREE.Color(
    biome === 'goa'
      ? '#6ba368'
      : biome === 'kashmir' || biome === 'himachal'
        ? '#5e7f63'
        : '#497d50'
  );
  const rockCol = new THREE.Color('#707b82');
  const snowCol = new THREE.Color('#f4f8fc');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z, biome);
    pos.setY(i, y);

    if (biome === 'goa') {
      const t = Math.max(0, Math.min(1, (z + 25) / 65));
      tmp.copy(lowCol).lerp(midCol, t * 0.45);
    } else if (y > 22) {
      tmp.copy(rockCol).lerp(snowCol, Math.min(1, (y - 22) / 10));
    } else if (y > 10) {
      tmp.copy(midCol).lerp(rockCol, Math.min(1, (y - 10) / 12));
    } else {
      tmp.copy(lowCol).lerp(midCol, Math.max(0, Math.min(1, y / 10)));
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: pbr.roughnessMap,
    aoMap: pbr.aoMap,
    aoMapIntensity: 0.72,
    roughness: biome === 'kashmir' ? 0.78 : 0.94,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Build a smooth winding scenic road ribbon draped right onto the terrain height.
 * @param {string} biome
 * @param {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }} roadPbr
 * @returns {THREE.Mesh[]}
 */
export function buildCurvedRoads(biome, roadPbr) {
  const mat = new THREE.MeshStandardMaterial({
    map: roadPbr.map,
    normalMap: roadPbr.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: roadPbr.roughnessMap,
    aoMap: roadPbr.aoMap,
    aoMapIntensity: 0.85,
    roughness: 0.92,
    metalness: 0.05,
  });

  const paths = [
    [
      new THREE.Vector3(0, 0, 56),
      new THREE.Vector3(2, 0, 26),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-2, 0, -24),
      new THREE.Vector3(4, 0, -56),
    ],
    [
      new THREE.Vector3(-56, 0, -4),
      new THREE.Vector3(-24, 0, -6),
      new THREE.Vector3(0, 0, -4),
      new THREE.Vector3(24, 0, -2),
      new THREE.Vector3(56, 0, -8),
    ],
  ];

  const meshes = [];
  for (const pts of paths) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const segs = 48;
    const width = 4.6;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const p = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const perp = new THREE.Vector3(-tangent.z, 0, tangent.x);

      const left = p.clone().addScaledVector(perp, width / 2);
      const right = p.clone().addScaledVector(perp, -width / 2);
      left.y = getTerrainHeight(left.x, left.z, biome) + 0.08;
      right.y = getTerrainHeight(right.x, right.z, biome) + 0.08;

      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      uvs.push(0, t * 12, 1, t * 12);

      if (i < segs) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const road = new THREE.Mesh(geo, mat);
    road.receiveShadow = true;
    meshes.push(road);
  }

  return meshes;
}
