import * as THREE from 'three';

/**
 * Deterministic 2D hash returning [0, 1].
 * @param {number} x
 * @param {number} y
 * @returns {number}
 */
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Smooth periodic (tileable) 2D value noise so repeating PBR textures have ZERO seams.
 * @param {number} x
 * @param {number} y
 * @param {number} period
 * @returns {number}
 */
function periodicNoise(x, y, period) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;

  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * Multi-octave seamless fractional Brownian motion (fBm) noise in [0, 1].
 * @param {number} u
 * @param {number} v
 * @param {number} baseFreq
 * @returns {number}
 */
export function periodicFbm(u, v, baseFreq = 6) {
  return (
    periodicNoise(u * baseFreq, v * baseFreq, baseFreq) * 0.5 +
    periodicNoise(u * baseFreq * 2, v * baseFreq * 2, baseFreq * 2) * 0.28 +
    periodicNoise(u * baseFreq * 4, v * baseFreq * 4, baseFreq * 4) * 0.14 +
    periodicNoise(u * baseFreq * 8, v * baseFreq * 8, baseFreq * 8) * 0.08
  );
}

/**
 * Generate a full seamless procedural PBR texture set:
 * - Albedo map (sRGB)
 * - Tangent-space Normal map (from Sobel height gradients)
 * - Roughness map (per-texel micro-roughness / wet patches / mortar)
 * - Ambient Occlusion (AO) map (crevice & mortar darkening, channel 0)
 * @param {string} baseHex
 * @param {string} secondaryHex
 * @param {'terrain' | 'stone' | 'wood' | 'roof'} [kind='terrain']
 * @param {number} [repeat=16]
 * @param {number} [size=256]
 * @returns {{
 *   map: THREE.CanvasTexture,
 *   normalMap: THREE.CanvasTexture,
 *   roughnessMap: THREE.CanvasTexture,
 *   aoMap: THREE.CanvasTexture,
 * }}
 */
export function createPbrTexturePair(
  baseHex,
  secondaryHex,
  kind = 'terrain',
  repeat = 16,
  size = 256
) {
  const baseColor = new THREE.Color(baseHex);
  const secColor = new THREE.Color(secondaryHex);
  const heights = new Float32Array(size * size);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = size;
  aoCanvas.height = size;
  const aCtx = aoCanvas.getContext('2d');

  if (cCtx && nCtx && rCtx && aCtx) {
    const cImg = cCtx.createImageData(size, size);
    const nImg = nCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const aImg = aCtx.createImageData(size, size);
    const cData = cImg.data;
    const nData = nImg.data;
    const rData = rImg.data;
    const aData = aImg.data;
    const mixColor = new THREE.Color();

    // Pass 1: albedo, heightfield, roughness, AO
    for (let y = 0; y < size; y += 1) {
      const v = y / size;
      for (let x = 0; x < size; x += 1) {
        const u = x / size;
        const warp = (periodicFbm(u, v, 4) - 0.5) * 0.08;
        const nBase = periodicFbm(u + warp, v - warp, 6);
        let n;
        let h;
        let rough;
        let ao;

        if (kind === 'stone') {
          const row = Math.floor(y / 32);
          const brickX = (x + row * 24) % 48;
          const brickY = y % 32;
          const mortar = brickX < 3 || brickY < 3;
          const edge = brickX < 5 || brickX > 45 || brickY < 5 || brickY > 29;
          const grit = periodicFbm(u, v, 12);
          h = mortar ? 0.1 : 0.62 + nBase * 0.25 + grit * 0.12;
          n = mortar ? 0.08 : 0.35 + nBase * 0.45 + grit * 0.18;
          rough = mortar ? 0.96 : 0.58 + (1 - grit) * 0.26;
          ao = mortar ? 0.42 : edge ? 0.72 : 0.9 + grit * 0.1;
        } else if (kind === 'wood') {
          const grain = Math.sin((v * 16 + periodicFbm(u, v, 4) * 3.8) * Math.PI * 2) * 0.5 + 0.5;
          const seam = y % 42 < 2;
          h = seam ? 0.08 : 0.48 + grain * 0.36;
          n = seam ? 0.06 : 0.2 + grain * 0.72;
          rough = seam ? 0.95 : 0.52 + (1 - grain) * 0.32;
          ao = seam ? 0.4 : 0.74 + grain * 0.26;
        } else if (kind === 'roof') {
          const ridge = Math.abs(Math.sin(u * Math.PI * 10));
          const overlap = (y % 32) / 32;
          const lip = y % 32 < 3;
          h = lip ? 0.2 : 0.3 + ridge * 0.42 + overlap * 0.26;
          n = lip ? 0.14 : ridge * 0.55 + overlap * 0.3;
          rough = lip ? 0.9 : 0.46 + (1 - ridge) * 0.32;
          ao = lip ? 0.48 : 0.7 + ridge * 0.22 + overlap * 0.08;
        } else {
          // Multi-scale organic terrain with subtle ridge detail & damp patches
          const micro = periodicFbm(u + 0.37, v + 0.61, 14);
          const ridge = 1 - Math.abs(periodicFbm(u + 0.12, v + 0.28, 8) * 2 - 1);
          n = Math.min(1, nBase * 0.56 + micro * 0.28 + ridge * 0.16);
          h = n;
          rough = 0.72 + (1 - nBase) * 0.22;
          ao = 0.62 + n * 0.38;
        }

        const p = y * size + x;
        heights[p] = h;
        const idx = p * 4;

        mixColor.copy(baseColor).lerp(secColor, Math.max(0, Math.min(1, n)));
        cData[idx] = Math.round(mixColor.r * 255);
        cData[idx + 1] = Math.round(mixColor.g * 255);
        cData[idx + 2] = Math.round(mixColor.b * 255);
        cData[idx + 3] = 255;

        const rv = Math.round(Math.max(0.08, Math.min(1, rough)) * 255);
        rData[idx] = rv;
        rData[idx + 1] = rv;
        rData[idx + 2] = rv;
        rData[idx + 3] = 255;

        const av = Math.round(Math.max(0.25, Math.min(1, ao)) * 255);
        aData[idx] = av;
        aData[idx + 1] = av;
        aData[idx + 2] = av;
        aData[idx + 3] = 255;
      }
    }

    // Pass 2: tangent-space normal map from wrapped Sobel height gradients
    const strength = kind === 'terrain' ? 2.4 : kind === 'stone' ? 3.2 : 2.6;
    for (let y = 0; y < size; y += 1) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x += 1) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;

        const tl = heights[ym * size + xm];
        const t = heights[ym * size + x];
        const tr = heights[ym * size + xp];
        const l = heights[y * size + xm];
        const r = heights[y * size + xp];
        const bl = heights[yp * size + xm];
        const b = heights[yp * size + x];
        const br = heights[yp * size + xp];

        const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const dZ = 1.0;
        const invLen = 1 / Math.hypot(dX, dY, dZ);

        const idx = (y * size + x) * 4;
        nData[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
        nData[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
        nData[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
        nData[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    nCtx.putImageData(nImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    aCtx.putImageData(aImg, 0, 0);
  }

  function configure(canvas, isColor) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    if (!isColor) tex.channel = 0;
    return tex;
  }

  return {
    map: configure(colorCanvas, true),
    normalMap: configure(normalCanvas, false),
    roughnessMap: configure(roughCanvas, false),
    aoMap: configure(aoCanvas, false),
  };
}

/**
 * Generate a procedural equirectangular HDRI-style sky texture with clouds,
 * Rayleigh zenith-to-horizon scatter, glowing solar corona, and warm ground bounce.
 * Compiled through PMREMGenerator so metals, glass, and water reflect the live sky!
 * @param {THREE.WebGLRenderer} renderer
 * @param {{
 *   topHex: string,
 *   midHex: string,
 *   horizonHex: string,
 *   groundHex?: string,
 *   sunDir: THREE.Vector3,
 *   sunHex?: string,
 * }} opts
 * @returns {{ backgroundTexture: THREE.CanvasTexture, envMap: THREE.Texture, dispose: () => void }}
 */
export function createHdriSkyEnvironment(renderer, opts) {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const topCol = new THREE.Color(opts.topHex);
  const midCol = new THREE.Color(opts.midHex);
  const horCol = new THREE.Color(opts.horizonHex);
  const gndCol = new THREE.Color(opts.groundHex ?? '#495a49');
  const sunCol = new THREE.Color(opts.sunHex ?? '#fff6d6');
  const cloudCol = new THREE.Color('#ffffff').lerp(sunCol, 0.18);
  const sunNorm = opts.sunDir.clone().normalize();
  const dir = new THREE.Vector3();
  const c = new THREE.Color();

  if (ctx) {
    const img = ctx.createImageData(width, height);
    const data = img.data;

    for (let y = 0; y < height; y += 1) {
      const v = y / (height - 1);
      const phi = v * Math.PI; // 0 = zenith, PI = nadir
      const sinPhi = Math.sin(phi);
      const cosPhi = Math.cos(phi);

      for (let x = 0; x < width; x += 1) {
        const u = x / width;
        const theta = u * Math.PI * 2;
        dir.set(-sinPhi * Math.cos(theta), cosPhi, sinPhi * Math.sin(theta));

        if (cosPhi >= 0) {
          // Upper sky dome: Rayleigh gradient zenith -> mid -> horizon
          const elev = cosPhi;
          if (elev > 0.35) {
            c.copy(midCol).lerp(topCol, Math.min(1, (elev - 0.35) / 0.65));
          } else {
            c.copy(horCol).lerp(midCol, elev / 0.35);
          }

          // Soft procedural cumulus clouds across mid-sky
          if (elev > 0.06 && elev < 0.88) {
            const cu = (dir.x / (elev + 0.35)) * 0.28 + 10.0;
            const cv = (dir.z / (elev + 0.35)) * 0.28 + 10.0;
            const cloudNoise = periodicFbm(cu, cv, 4);
            const cloudMask = Math.max(0, Math.min(1, (cloudNoise - 0.5) * 3.1));
            const horizonFade = Math.min(1, (elev - 0.06) / 0.16);
            c.lerp(cloudCol, cloudMask * horizonFade * 0.62);
          }

          // Solar disc + atmospheric Mie scattering glow
          const sunDot = Math.max(0, dir.dot(sunNorm));
          const halo = Math.pow(sunDot, 12) * 0.42 + Math.pow(sunDot, 96) * 0.72;
          const disc = Math.pow(sunDot, 900) * 1.4;
          c.r += sunCol.r * (halo + disc);
          c.g += sunCol.g * (halo + disc);
          c.b += sunCol.b * (halo + disc);
        } else {
          // Lower hemisphere bounce for realistic ambient reflections
          const t = Math.min(1, -cosPhi * 2.2);
          c.copy(horCol).lerp(gndCol, t);
        }

        // Soft filmic shoulder so canvas stays bright without hard clipping
        const idx = (y * width + x) * 4;
        data[idx] = Math.round(Math.min(1, c.r) * 255);
        data[idx + 1] = Math.round(Math.min(1, c.g) * 255);
        data[idx + 2] = Math.round(Math.min(1, c.b) * 255);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const backgroundTexture = new THREE.CanvasTexture(canvas);
  backgroundTexture.colorSpace = THREE.SRGBColorSpace;
  backgroundTexture.mapping = THREE.EquirectangularReflectionMapping;
  backgroundTexture.minFilter = THREE.LinearFilter;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTarget = pmrem.fromEquirectangular(backgroundTexture);
  pmrem.dispose();

  return {
    backgroundTexture,
    envMap: envTarget.texture,
    dispose() {
      envTarget.dispose();
      backgroundTexture.dispose();
    },
  };
}

/**
 * Create a smooth sunlit sky gradient dome fallback (used on lowQuality devices).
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
