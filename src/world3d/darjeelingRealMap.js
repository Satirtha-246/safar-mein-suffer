import * as THREE from 'three';

/**
 * Exact 2D coordinates & target elevations for REAL-WORLD DARJEELING geography.
 * North = -Z (Tiger Hill & Kanchenjunga snow peaks), South = +Z (Ghum Station),
 * East = +X (Happy Valley Tea Garden, Peace Pagoda), West = -X (Lepchajagat, Rock Garden).
 */
export const DARJEELING_LANDMARKS = [
  {
    id: 'ghum-station',
    name: 'Ghum Station (2,258 m)',
    x: 0,
    z: 360,
    targetY: 24,
    role: 'leader',
    actionLabel: 'Drop Route Pin (+8 Fr)',
    color: '#eab308',
    cost: 0,
    isRentalHub: true,
    description: 'Highest DHR Toy Train station · Trip Spawn & Rental Hub',
  },
  {
    id: 'batasia-loop',
    name: 'Batasia Loop & War Memorial',
    x: 40,
    z: 210,
    targetY: 18,
    role: 'negotiator',
    actionLabel: 'Rent / Haggle Jeep & Bike',
    color: '#7c3aed',
    cost: 700,
    isRentalHub: true,
    description: 'Iconic spiral railway loop circling the War Memorial garden',
  },
  {
    id: 'tea-garden',
    name: 'Happy Valley Tea Garden',
    x: 220,
    z: 80,
    targetY: 14,
    role: 'explorer',
    actionLabel: 'Inspect Tea Estate (+₹450)',
    color: '#059669',
    cost: 0,
    description: 'Stepped green tea terraces overlooking the valley',
  },
  {
    id: 'mall-road',
    name: 'Mall Road / Chowrasta',
    x: 0,
    z: 0,
    targetY: 26,
    role: 'cashier',
    actionLabel: 'Inspect Mall Stalls Bill',
    color: '#0f766e',
    cost: 800,
    scamChance: 0.45,
    isRentalHub: true,
    description: 'Bustling pedestrian plaza, colonial shops, benches & Clock Tower',
  },
  {
    id: 'momo-chowrasta',
    name: 'Keventers & Momo Hub',
    x: 42,
    z: -24,
    targetY: 26,
    role: 'foodie',
    actionLabel: 'Serve Hot Momos (+18 St)',
    color: '#ea580c',
    cost: 350,
    description: 'Iconic Darjeeling breakfast & steaming momo corner',
  },
  {
    id: 'peace-pagoda',
    name: 'Peace Pagoda (Japanese Temple)',
    x: 155,
    z: -90,
    targetY: 42,
    role: 'health-guard',
    actionLabel: 'Rest & Ginger Tea (+28 St)',
    color: '#dc2626',
    cost: 150,
    description: 'Tranquil white Buddhist stupa overlooking Darjeeling hills',
  },
  {
    id: 'hmi-zoo',
    name: 'HMI & Padmaja Naidu Zoo Gate',
    x: -190,
    z: -150,
    targetY: 36,
    role: 'luggage-manager',
    actionLabel: 'Secure Gear & Backpacks',
    color: '#0284c7',
    cost: 0,
    description: 'Heritage Himalayan Mountaineering Institute hillside gate',
  },
  {
    id: 'lepchajagat',
    name: 'Lepchajagat Pine Forest',
    x: -360,
    z: 120,
    targetY: 34,
    role: 'navigator',
    actionLabel: 'Clear Mist Signpost',
    color: '#4f46e5',
    cost: 0,
    description: 'Quiet misty pine & oak forest road with wooden homestays',
  },
  {
    id: 'rock-garden',
    name: 'Rock Garden (Barbotey) Falls',
    x: -270,
    z: -290,
    targetY: -16,
    role: 'photographer',
    actionLabel: 'Snap Waterfall Postcard',
    color: '#db2777',
    cost: 0,
    description: 'Steep downhill hairpins, rock terraces, bridge & waterfall',
  },
  {
    id: 'tiger-hill',
    name: 'Tiger Hill (2,590 m) Summit',
    x: 0,
    z: -340,
    targetY: 74,
    role: 'any',
    actionLabel: 'End Day · Kanchenjunga View',
    color: '#2563eb',
    cost: 0,
    description: 'Highest peak observatory facing Mount Kanchenjunga snow range',
  },
];

/**
 * Smooth Gaussian hill blending helper for authentic real-world Darjeeling elevation!
 */
function bump(x, z, cx, cz, radius, delta) {
  const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
  return Math.exp(-d2 / (2 * radius * radius)) * delta;
}

/**
 * Compute continuous real-world Darjeeling terrain elevation:
 * - Ghum (+24 m), Batasia Loop (+18 m), Mall Road (+26 m)
 * - Happy Valley Tea Garden stepped terraces (+14 m)
 * - Peace Pagoda (+42 m), HMI/Zoo (+36 m), Lepchajagat (+34 m)
 * - Rock Garden deep ravine (-16 m)
 * - Tiger Hill highest summit (+74 m)
 * - Dramatic steep Himalayan valleys & outer mountain rim!
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function getDarjeelingRealHeight(x, z) {
  // Base mid-altitude ridge running south-to-north along Hill Cart / Mall ridge
  let h = 18;

  // Regional elevation landmarks (exact Gaussian blend for smooth drivable slopes!)
  h += bump(x, z, 0, 360, 115, 6); // Ghum Station plateau (~24 m)
  h += bump(x, z, 40, 210, 95, 0); // Batasia Loop (~18 m)
  h += bump(x, z, 0, 0, 125, 8); // Mall Road / Chowrasta (~26 m)
  h += bump(x, z, 155, -90, 95, 24); // Peace Pagoda ridge (~42 m)
  h += bump(x, z, -190, -150, 105, 18); // HMI / Zoo terrace (~36 m)
  h += bump(x, z, -360, 120, 125, 16); // Lepchajagat forest ridge (~34 m)
  h += bump(x, z, 0, -340, 145, 56); // Tiger Hill summit (~74 m!)
  h += bump(x, z, 220, 80, 140, -4); // Happy Valley slope (~14 m)
  h += bump(x, z, -270, -290, 105, -34); // Rock Garden ravine (-16 m!)

  // Gentle organic Himalayan undulations
  h +=
    Math.sin(x * 0.011) * Math.cos(z * 0.01) * 4.5 +
    Math.sin(x * 0.025 + 1.2) * Math.sin(z * 0.022 + 0.6) * 1.9;

  // Stepped agricultural tea terraces on Happy Valley eastern hillside!
  const teaDist = Math.hypot(x - 220, z - 80);
  if (teaDist < 130) {
    const tBlend = 1 - teaDist / 130;
    const stepH = Math.floor(h / 2.2) * 2.2;
    h = h * (1 - tBlend * 0.55) + stepH * (tBlend * 0.55);
  }

  // Deep valley drop-offs outside roads & soaring perimeter border ridges
  const dist = Math.hypot(x, z);
  if (dist > 475) {
    h += (dist - 475) * 0.36;
  }

  return h;
}

/**
 * Build the authentic Darjeeling road network connecting EVERY iconic landmark:
 * - Main Hill Cart Road (Ghum -> Batasia Loop -> Mall Road -> Peace Pagoda -> Tiger Hill)
 * - Eastern Tea Garden Loop (Batasia Loop -> Happy Valley Tea Garden -> Mall Road)
 * - Western Forest & Waterfall Loop (Mall Road -> Lepchajagat -> HMI/Zoo -> Rock Garden -> Tiger Hill)
 */
export function getDarjeelingRoadCurves() {
  const mainHillCart = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0, 360), // Ghum Station
      new THREE.Vector3(24, 0, 290),
      new THREE.Vector3(40, 0, 210), // Batasia Loop
      new THREE.Vector3(18, 0, 120),
      new THREE.Vector3(0, 0, 0), // Mall Road / Chowrasta
      new THREE.Vector3(42, 0, -24), // Keventers / Momo Hub
      new THREE.Vector3(155, 0, -90), // Peace Pagoda
      new THREE.Vector3(120, 0, -185),
      new THREE.Vector3(60, 0, -260),
      new THREE.Vector3(-42, 0, -295), // Tiger Hill hairpin switchback
      new THREE.Vector3(0, 0, -340), // Tiger Hill Summit!
    ],
    false,
    'catmullrom',
    0.45
  );

  const teaLoop = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(40, 0, 210), // Batasia Loop
      new THREE.Vector3(145, 0, 165),
      new THREE.Vector3(220, 0, 80), // Happy Valley Tea Garden
      new THREE.Vector3(180, 0, 10),
      new THREE.Vector3(42, 0, -24), // Connects back to Mall Road
    ],
    false,
    'catmullrom',
    0.45
  );

  const westForestLoop = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0, 0), // Mall Road
      new THREE.Vector3(-125, 0, 55),
      new THREE.Vector3(-260, 0, 105),
      new THREE.Vector3(-360, 0, 120), // Lepchajagat Pine Forest
      new THREE.Vector3(-320, 0, -15),
      new THREE.Vector3(-190, 0, -150), // HMI / Zoo Gate
      new THREE.Vector3(-235, 0, -225), // Rock Garden hairpin 1
      new THREE.Vector3(-310, 0, -255), // Rock Garden hairpin 2
      new THREE.Vector3(-270, 0, -290), // Rock Garden Waterfall!
      new THREE.Vector3(-150, 0, -325),
      new THREE.Vector3(0, 0, -340), // Joins Tiger Hill Summit!
    ],
    false,
    'catmullrom',
    0.45
  );

  const totalLength = Math.round(
    mainHillCart.getLength() + teaLoop.getLength() + westForestLoop.getLength()
  );

  return { mainHillCart, teaLoop, westForestLoop, totalLength };
}

/**
 * Build the iconic Batasia Loop spiral DHR railway ring circling the War Memorial Garden!
 */
export function buildBatasiaSpiralLoop(parent) {
  const cx = 40;
  const cz = 210;
  const radius = 26;
  const pts = [];
  for (let i = 0; i <= 48; i += 1) {
    const a = (i / 48) * Math.PI * 2;
    const x = cx + Math.cos(a) * radius;
    const z = cz + Math.sin(a) * radius;
    pts.push(new THREE.Vector3(x, getDarjeelingRealHeight(x, z) + 0.35, z));
  }
  const railCurve = new THREE.CatmullRomCurve3(pts, true);
  const railGeo = new THREE.TubeGeometry(railCurve, 72, 0.24, 6, true);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.78,
    roughness: 0.3,
  });
  parent.add(new THREE.Mesh(railGeo, railMat));

  // Inner garden ring
  const innerCurve = new THREE.CatmullRomCurve3(
    pts.map((p) => {
      const dx = p.x - cx;
      const dz = p.z - cz;
      const len = Math.hypot(dx, dz) || 1;
      return new THREE.Vector3(p.x - (dx / len) * 1.4, p.y, p.z - (dz / len) * 1.4);
    }),
    true
  );
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 72, 0.24, 6, true), railMat));
}

/**
 * Build the towering snow-capped Mount Kanchenjunga panoramic horizon range
 * visible from Tiger Hill Observatory & Mall Road!
 */
export function buildKanchenjungaRange(parent) {
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8fc,
    roughness: 0.65,
    metalness: 0.05,
  });
  const peaks = [
    { x: -340, z: -860, h: 280, r: 220 },
    { x: -110, z: -900, h: 360, r: 260 }, // Kanchenjunga main summit!
    { x: 160, z: -880, h: 310, r: 240 },
    { x: 420, z: -840, h: 250, r: 210 },
  ];
  for (const pk of peaks) {
    const geo = new THREE.ConeGeometry(pk.r, pk.h, 7);
    const mesh = new THREE.Mesh(geo, snowMat);
    mesh.position.set(pk.x, pk.h * 0.42, pk.z);
    mesh.rotation.y = pk.x * 0.01;
    parent.add(mesh);
  }
}

/**
 * Build the animated Rock Garden (Barbotey) mountain waterfall + rising mist particles!
 */
export function buildRockGardenWaterfall(parent) {
  const wx = -270;
  const wz = -318;
  const baseY = getDarjeelingRealHeight(wx, wz);

  const fallMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.22,
    transparent: true,
    opacity: 0.78,
    roughness: 0.12,
    metalness: 0.3,
  });
  const fallMesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 34, 8, 12), fallMat);
  fallMesh.position.set(wx, baseY + 16, wz);
  parent.add(fallMesh);

  // Waterfall plunge pool
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(15, 28),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.12,
      metalness: 0.55,
      transparent: true,
      opacity: 0.85,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(wx, baseY + 0.5, wz + 12);
  parent.add(pool);

  // Mist spray particles rising from the waterfall base
  const count = 48;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = wx + (Math.random() - 0.5) * 16;
    pos[i * 3 + 1] = baseY + Math.random() * 10;
    pos[i * 3 + 2] = wz + 4 + Math.random() * 10;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mist = new THREE.Points(
    mistGeo,
    new THREE.PointsMaterial({ color: 0xe0f2fe, size: 1.8, transparent: true, opacity: 0.52 })
  );
  parent.add(mist);

  return {
    update(dt, timeSec) {
      fallMat.opacity = 0.7 + Math.sin(timeSec * 6) * 0.08;
      const arr = mistGeo.attributes.position.array;
      for (let i = 0; i < count; i += 1) {
        arr[i * 3 + 1] += dt * 2.2;
        if (arr[i * 3 + 1] > baseY + 12) arr[i * 3 + 1] = baseY + 0.5;
      }
      mistGeo.attributes.position.needsUpdate = true;
    },
  };
}
