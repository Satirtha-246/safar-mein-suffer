import * as THREE from 'three';

/**
 * Create a crisp floating signboard sprite texture using an offscreen Canvas.
 * @param {string} text
 * @param {string} [bgColor='#18232d']
 * @param {string} [textColor='#ffffff']
 * @returns {THREE.Sprite}
 */
export function createTextSprite(text, bgColor = '#18232d', textColor = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(6, 8, 244, 48, 22);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text).slice(0, 18), 128, 33);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(4.2, 1.05, 1);
  return sprite;
}

/**
 * Create a lightweight sky gradient dome matching each destination biome.
 * @param {string} topHex
 * @param {string} bottomHex
 * @returns {THREE.Mesh}
 */
export function createSkyDome(topHex = '#7fb8d9', bottomHex = '#e6f2f6') {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, topHex);
    grad.addColorStop(0.65, bottomHex);
    grad.addColorStop(1, bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 128);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, fog: false });
  return new THREE.Mesh(new THREE.SphereGeometry(125, 12, 8), mat);
}

/**
 * Create a subtle stylized cobblestone / sand ground texture pattern.
 * @param {string} baseColor
 * @returns {THREE.CanvasTexture}
 */
export function createGroundTexture(baseColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 64; i += 1) {
      const x = (i * 37) % 128;
      const y = (i * 59) % 128;
      ctx.fillRect(x, y, 8, 8);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let i = 0; i < 48; i += 1) {
      const x = (i * 53) % 128;
      const y = (i * 29) % 128;
      ctx.fillRect(x, y, 6, 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}
