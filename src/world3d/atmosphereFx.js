import * as THREE from 'three';

let sharedContactShadowTex = null;

/**
 * Lazily generate a smooth radial-gradient contact Ambient Occlusion shadow texture.
 * Shared across all characters, vehicles, buildings, and kiosks (tiny memory footprint).
 * @returns {THREE.CanvasTexture}
 */
function getContactShadowTexture() {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(12, 18, 26, 0.72)');
    grad.addColorStop(0.45, 'rgba(12, 18, 26, 0.34)');
    grad.addColorStop(0.78, 'rgba(12, 18, 26, 0.08)');
    grad.addColorStop(1.0, 'rgba(12, 18, 26, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  sharedContactShadowTex = new THREE.CanvasTexture(canvas);
  sharedContactShadowTex.userData = { shared: true };
  return sharedContactShadowTex;
}

/**
 * Soft grounded contact AO shadow disc to eliminate floating meshes.
 * @param {number} [radius=1.0]
 * @param {number} [opacity=0.65]
 * @returns {THREE.Mesh}
 */
export function createContactShadow(radius = 1.0, opacity = 0.65) {
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.04;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Patch a MeshStandardMaterial with fast backlit Subsurface Scattering (SSS)
 * so leaves, palm fronds, and character skin glow warmly when backlit by the sun!
 * @param {THREE.MeshStandardMaterial} material
 * @param {THREE.Vector3} sunDir
 * @param {number} [sssHex=0x9ce05a]
 * @param {number} [strength=0.45]
 */
export function applySubsurfaceScattering(material, sunDir, sssHex = 0x9ce05a, strength = 0.45) {
  const sunVec = sunDir.clone().normalize();
  const sssColor = new THREE.Color(sssHex);
  material.customProgramCacheKey = () => `sss-${sssHex}-${strength}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSssSunDir = { value: sunVec };
    shader.uniforms.uSssColor = { value: sssColor };
    shader.uniforms.uSssStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uSssSunDir;
uniform vec3 uSssColor;
uniform float uSssStrength;`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 sssViewDir = normalize(vViewPosition);
vec3 sssLightView = normalize((viewMatrix * vec4(uSssSunDir, 0.0)).xyz);
float sssBack = pow(clamp(dot(sssViewDir, -sssLightView + normalize(normal) * 0.42), 0.0, 1.0), 3.0);
gl_FragColor.rgb += uSssColor * sssBack * uSssStrength;
#include <dithering_fragment>`
      );
  };
  material.needsUpdate = true;
}

/**
 * Build soft additive volumetric sun god-ray light shafts fanning gently across the valley.
 * @param {THREE.Vector3} sunDir
 * @param {number} [colorHex=0xffeab3]
 * @param {boolean} [lowQuality=false]
 * @returns {{ group: THREE.Group, update: (timeSec: number) => void }}
 */
export function createVolumetricSunShafts(sunDir, colorHex = 0xffeab3, lowQuality = false) {
  const group = new THREE.Group();
  const shaftCount = lowQuality ? 2 : 5;
  const col = new THREE.Color(colorHex);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: col },
      uTime: { value: 0 },
      uIntensity: { value: lowQuality ? 0.045 : 0.075 },
    },
    vertexShader: `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPos.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}`,
    fragmentShader: `
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main() {
  float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
  float edgeFade = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.65);
  float shimmer = 0.85 + 0.15 * sin(uTime * 0.45 + vUv.y * 5.0);
  float alpha = verticalFade * edgeFade * uIntensity * shimmer;
  gl_FragColor = vec4(uColor, alpha);
}`,
  });

  const up = new THREE.Vector3(0, 1, 0);
  const rayDir = sunDir.clone().normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(up, rayDir);

  for (let i = 0; i < shaftCount; i += 1) {
    const spread = (i - (shaftCount - 1) / 2) * 18;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 13.5, 92, 14, 1, true), mat);
    shaft.quaternion.copy(quat);
    shaft.position.set(spread * 0.9, 32, -8 + Math.abs(spread) * 0.35);
    shaft.position.addScaledVector(rayDir, 18);
    group.add(shaft);
  }

  return {
    group,
    update(timeSec) {
      mat.uniforms.uTime.value = timeSec;
    },
  };
}

/**
 * Create a subtle warm volumetric glow cone under a street lamp.
 * @param {number} [colorHex=0xffdc8a]
 * @returns {THREE.Mesh}
 */
export function createLampLightCone(colorHex = 0xffdc8a) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float fade = smoothstep(0.0, 0.95, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
  gl_FragColor = vec4(uColor, fade * 0.14);
}`,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 4.1, 14, 1, true), mat);
  cone.position.y = 2.15;
  return cone;
}

/**
 * Rich multi-layer particle system:
 * 1) Ambient biome weather (snow / rain / mist / sun motes)
 * 2) Golden floating dust / pollen motes
 * 3) Reactive pooled footstep dust puffs behind the player when moving!
 * @param {THREE.Scene} scene
 * @param {string} type
 * @param {number} halfExtent
 * @param {boolean} lowQuality
 */
export function createAtmosphericParticles(scene, type, halfExtent, lowQuality) {
  // 1) Biome weather layer
  const count = lowQuality ? 40 : 120;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (((i * 73) % 100) / 100 - 0.5) * halfExtent * 1.9;
    positions[i * 3 + 1] = 0.8 + ((i * 31) % 22);
    positions[i * 3 + 2] = (((i * 59) % 100) / 100 - 0.5) * halfExtent * 1.9;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const color =
    type === 'snow' ? 0xffffff : type === 'rain' ? 0xbae6fd : type === 'uv' ? 0xffe4a0 : 0xe4f3fa;
  const size = type === 'snow' ? 0.42 : type === 'rain' ? 0.24 : 0.52;
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: type === 'fog' ? 0.52 : 0.78,
      depthWrite: false,
    })
  );
  scene.add(points);

  // 2) Floating warm ambient motes / fireflies
  const moteCount = lowQuality ? 16 : 48;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i += 1) {
    motePos[i * 3] = (((i * 41) % 100) / 100 - 0.5) * 68;
    motePos[i * 3 + 1] = 0.7 + ((i * 17) % 10) * 0.6;
    motePos[i * 3 + 2] = (((i * 83) % 100) / 100 - 0.5) * 68;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      color: 0xffe9a8,
      size: 0.28,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(motes);

  // 3) Reactive footstep dust puff pool
  const dustCount = lowQuality ? 10 : 28;
  const dustPos = new Float32Array(dustCount * 3);
  const dustAge = new Float32Array(dustCount);
  dustAge.fill(10);
  let dustCursor = 0;
  for (let i = 0; i < dustCount; i += 1) {
    dustPos[i * 3 + 1] = -999;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xe6d8c3,
      size: 0.68,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  scene.add(dustPoints);

  const fallSpeed = type === 'rain' ? 15 : type === 'snow' ? 2.5 : 0.4;
  let stepAccum = 0;

  return {
    spawnFootstep(x, y, z) {
      dustPos[dustCursor * 3] = x + (Math.random() - 0.5) * 0.42;
      dustPos[dustCursor * 3 + 1] = y + 0.16;
      dustPos[dustCursor * 3 + 2] = z + (Math.random() - 0.5) * 0.42;
      dustAge[dustCursor] = 0;
      dustCursor = (dustCursor + 1) % dustCount;
    },
    update(dt, timeSec, player) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i += 1) {
        arr[i * 3 + 1] -= fallSpeed * dt;
        arr[i * 3] += Math.sin(timeSec * 0.7 + i) * 0.25 * dt;
        if (arr[i * 3 + 1] < 0.2) arr[i * 3 + 1] = 22;
      }
      geo.attributes.position.needsUpdate = true;

      const mArr = moteGeo.attributes.position.array;
      for (let i = 0; i < moteCount; i += 1) {
        mArr[i * 3] += Math.sin(timeSec * 0.6 + i * 1.7) * 0.42 * dt;
        mArr[i * 3 + 1] += Math.cos(timeSec * 0.9 + i * 1.3) * 0.28 * dt;
        mArr[i * 3 + 2] += Math.sin(timeSec * 0.5 + i * 2.1) * 0.42 * dt;
      }
      moteGeo.attributes.position.needsUpdate = true;

      if (player && (player.speed ?? 0) > 1.2) {
        stepAccum += dt * (player.speed > 6 ? 12 : 6);
        if (stepAccum >= 1) {
          stepAccum = 0;
          this.spawnFootstep(player.x, player.y ?? 0, player.z);
        }
      }

      for (let i = 0; i < dustCount; i += 1) {
        if (dustAge[i] < 0.9) {
          dustAge[i] += dt;
          dustPos[i * 3 + 1] += dt * 0.85;
          if (dustAge[i] >= 0.9) dustPos[i * 3 + 1] = -999;
        }
      }
      dustGeo.attributes.position.needsUpdate = true;
    },
  };
}
