import * as THREE from 'three';

/**
 * Simple deterministic 2D value noise for smooth organic PBR textures.
 * @param {number} x
 * @param {number} y
 * @returns {number}
 */
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y) {
  return (
    smoothNoise(x, y) * 0.52 +
    smoothNoise(x * 2.1, y * 2.1) * 0.28 +
    smoothNoise(x * 4.3, y * 4.3) * 0.14 +
    smoothNoise(x * 8.7, y * 8.7) * 0.06
  );
}

/**
 * Generate smooth, seamless-feeling PBR albedo + bump CanvasTexture pair (256-512px).
 * Eliminates the flat/pixelated look with zero external image downloads.
 * @param {string} baseHex
 * @param {string} secondaryHex
 * @param {'terrain' | 'stone' | 'wood' | 'roof'} kind
 * @param {number} [repeat=16]
 * @returns {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }}
 */
export function createPbrTexturePair(baseHex, secondaryHex, kind = 'terrain', repeat = 16) {
  const size = 256;
  const baseColor = new THREE.Color(baseHex);
  const secColor = new THREE.Color(secondaryHex);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    const cImg = cCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);
    const cData = cImg.data;
    const bData = bImg.data;
    const mixColor = new THREE.Color();

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const u = x / size;
        const v = y / size;
        // Periodic sampling feel
        let n = fbm(u * 8, v * 8);
        let h;

        if (kind === 'stone') {
          const brickX = (x + Math.floor(y / 32) * 24) % 48;
          const brickY = y % 32;
          const mortar = brickX < 3 || brickY < 3;
          h = mortar ? 0.18 : 0.62 + n * 0.3;
          n = mortar ? 0.08 : 0.35 + n * 0.55;
        } else if (kind === 'wood') {
          const grain = Math.sin((v * 18 + fbm(u * 4, v * 2) * 3.5) * Math.PI) * 0.5 + 0.5;
          const seam = y % 42 < 2;
          h = seam ? 0.12 : 0.5 + grain * 0.35;
          n = seam ? 0.1 : grain * 0.75;
        } else if (kind === 'roof') {
          const ridge = Math.abs(Math.sin(u * Math.PI * 10));
          const overlap = (y % 28) / 28;
          h = 0.35 + ridge * 0.4 + overlap * 0.25;
          n = ridge * 0.5 + overlap * 0.35;
        } else {
          // Organic multi-tone terrain (grass/sand/snow)
          const micro = fbm(u * 24 + 13, v * 24 + 7);
          n = n * 0.68 + micro * 0.32;
          h = n;
        }

        mixColor.copy(baseColor).lerp(secColor, Math.max(0, Math.min(1, n)));
        const idx = (y * size + x) * 4;
        cData[idx] = Math.round(mixColor.r * 255);
        cData[idx + 1] = Math.round(mixColor.g * 255);
        cData[idx + 2] = Math.round(mixColor.b * 255);
        cData[idx + 3] = 255;

        const bv = Math.round(Math.max(0, Math.min(1, h)) * 255);
        bData[idx] = bv;
        bData[idx + 1] = bv;
        bData[idx + 2] = bv;
        bData[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeat, repeat);

  return { map, bumpMap };
}

/**
 * Create a smooth sunlit sky gradient dome with soft sun glow and horizon haze.
 * @param {string} topHex
 * @param {string} midHex
 * @param {string} horizonHex
 * @param {number} [radius=320]
 * @returns {THREE.Mesh}
 */
export function createRealisticSkyDome(topHex, midHex, horizonHex, radius = 320) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, topHex);
    grad.addColorStop(0.38, midHex);
    grad.addColorStop(0.54, horizonHex);
    grad.addColorStop(1.0, horizonHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 512);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), mat);
}

/**
 * Generate a crisp analog clock face texture for the Darjeeling clock tower.
 * @returns {THREE.CanvasTexture}
 */
export function createClockFaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fff9ec';
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b2f2f';
    ctx.lineWidth = 10;
    ctx.stroke();

    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
      ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
      ctx.lineWidth = i % 3 === 0 ? 7 : 4;
      ctx.stroke();
    }

    ctx.strokeStyle = '#18232d';
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 - 44, 128 - 40);
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + 64, 128 - 28);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a smooth high-res window glass texture with warm interior glow.
 * @returns {THREE.CanvasTexture}
 */
export function createWindowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#ffd88a');
    g.addColorStop(1, '#c8843b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#3f2e21';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 128);
    ctx.moveTo(0, 64);
    ctx.lineTo(128, 64);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
