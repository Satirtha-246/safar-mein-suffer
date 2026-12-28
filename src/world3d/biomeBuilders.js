import * as THREE from 'three';

/**
 * Build a signature low-poly vehicle for each Indian destination biome.
 * @param {string} vehicleType
 * @returns {THREE.Group}
 */
export function buildHeroVehicle(vehicleType) {
  const group = new THREE.Group();

  if (vehicleType === 'toy-train') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 2.2, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x1e5c8a, flatShading: true })
    );
    body.position.y = 1.4;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 0.3, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x26323d, flatShading: true })
    );
    roof.position.y = 2.6;
    const chimney = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.32, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x1f2933, flatShading: true })
    );
    chimney.position.set(1.7, 3.0, 0);
    const coach = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.0, 2.1),
      new THREE.MeshStandardMaterial({ color: 0xd94848, flatShading: true })
    );
    coach.position.set(-5.2, 1.3, 0);
    group.add(body, roof, chimney, coach);
  } else if (vehicleType === 'scooter') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.9, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, flatShading: true })
    );
    body.position.y = 0.7;
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.3, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x451a03, flatShading: true })
    );
    seat.position.set(0, 1.2, -0.2);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.14, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true })
    );
    bar.position.set(0, 1.45, 0.75);
    group.add(body, seat, bar);
  } else if (vehicleType === 'houseboat') {
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.1, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, flatShading: true })
    );
    hull.position.y = 0.55;
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 4.4, 6, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xc2955d, flatShading: true })
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.position.set(0, 1.1, 0);
    group.add(hull, canopy);
  } else if (vehicleType === 'shikara') {
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.65, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x4a2c1d, flatShading: true })
    );
    hull.position.y = 0.4;
    const curtain = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.35, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, flatShading: true })
    );
    curtain.position.y = 1.4;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.2, 1.85),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, flatShading: true })
    );
    roof.position.y = 2.15;
    group.add(hull, curtain, roof);
  } else {
    // Tempo Traveller / 4x4 Sumo
    const bodyColor = vehicleType === 'tempo' ? 0xf8fafc : 0x334155;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.9, 4.8),
      new THREE.MeshStandardMaterial({ color: bodyColor, flatShading: true })
    );
    body.position.y = 1.25;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.46, 0.35, 4.84),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, flatShading: true })
    );
    stripe.position.y = 1.05;
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.25, 3.0),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, flatShading: true })
    );
    rack.position.y = 2.3;
    group.add(body, stripe, rack);
  }

  return group;
}

/**
 * Populate perimeter flora with InstancedMesh (low draw calls on mobile Android!).
 * @param {THREE.Scene} scene
 * @param {string} treeType
 * @param {number} halfExtent
 * @param {boolean} lowQuality
 */
export function addBiomeTrees(scene, treeType, halfExtent, lowQuality) {
  const count = lowQuality ? 20 : 36;
  const dummy = new THREE.Object3D();

  const trunkColor = treeType === 'palm' ? 0x9c7248 : 0x6b4f35;
  const foliageColor = treeType === 'chinar' ? 0xc2410c : treeType === 'palm' ? 0x2f855a : 0x2f6d48;

  const trunkGeo =
    treeType === 'palm'
      ? new THREE.CylinderGeometry(0.18, 0.3, 4.4, 5)
      : new THREE.CylinderGeometry(0.28, 0.36, 2.2, 5);
  const crownGeo =
    treeType === 'palm'
      ? new THREE.ConeGeometry(2.6, 1.2, 6)
      : treeType === 'chinar'
        ? new THREE.DodecahedronGeometry(2.1, 0)
        : new THREE.ConeGeometry(1.8, 4.6, 6);

  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({ color: trunkColor, flatShading: true }),
    count
  );
  const crowns = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ color: foliageColor, flatShading: true }),
    count
  );

  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const dist = halfExtent - 2.2 + (i % 3) * 1.4;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    const scale = 0.85 + (i % 4) * 0.14;

    dummy.position.set(tx, treeType === 'palm' ? 2.2 : 1.1, tz);
    dummy.rotation.set(0, 0, treeType === 'palm' ? (i % 2 === 0 ? 0.12 : -0.12) : 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, treeType === 'palm' ? 4.4 * scale : 3.8 * scale, tz);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  }

  scene.add(trunks, crowns);
}

/**
 * Add colorful low-poly Himalayan prayer flags across the town center.
 * @param {THREE.Scene} scene
 */
export function addPrayerFlags(scene) {
  const colors = [0x2563eb, 0xffffff, 0xdc2626, 0x16a34a, 0xeab308];
  const group = new THREE.Group();
  for (let i = 0; i < 12; i += 1) {
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.45, 0.04),
      new THREE.MeshBasicMaterial({ color: colors[i % colors.length] })
    );
    const t = i / 11;
    flag.position.set(-14 + t * 28, 7.2 - Math.sin(t * Math.PI) * 1.1, -6);
    group.add(flag);
  }
  scene.add(group);
}

/**
 * Add lightweight weather particles (fog/snow/rain/sun motes).
 * @param {THREE.Scene} scene
 * @param {string} type
 * @param {number} halfExtent
 * @param {boolean} lowQuality
 */
export function createWeatherSystem(scene, type, halfExtent, lowQuality) {
  const count = lowQuality ? 20 : 55;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (((i * 73) % 100) / 100 - 0.5) * halfExtent * 1.8;
    positions[i * 3 + 1] = 1 + ((i * 31) % 18);
    positions[i * 3 + 2] = (((i * 59) % 100) / 100 - 0.5) * halfExtent * 1.8;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const color =
    type === 'snow' ? 0xffffff : type === 'rain' ? 0xbae6fd : type === 'uv' ? 0xffe4a0 : 0xe2f1f8;
  const size = type === 'snow' ? 0.45 : type === 'rain' ? 0.25 : 0.65;
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.72 })
  );
  scene.add(points);

  const fallSpeed = type === 'rain' ? 14 : type === 'snow' ? 2.6 : 0.45;
  return {
    update(dt) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i += 1) {
        arr[i * 3 + 1] -= fallSpeed * dt;
        if (arr[i * 3 + 1] < 0.2) {
          arr[i * 3 + 1] = 18;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
