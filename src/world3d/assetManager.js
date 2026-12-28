import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { createHdriSkyEnvironment, createPbrTexturePair } from './pbrTextures.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/assets/draco/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

const rgbeLoader = new RGBELoader();
const texLoader = new THREE.TextureLoader();

const modelTemplateCache = new Map();

/**
 * Load a single Texture with wrapping, colorSpace, and anisotropy.
 * @param {string} url
 * @param {boolean} isColor
 * @param {number} repeat
 * @returns {Promise<THREE.Texture | null>}
 */
function loadTextureSafe(url, isColor, repeat = 1) {
  return new Promise((resolve) => {
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeat, repeat);
        tex.anisotropy = 4;
        if (!isColor) tex.channel = 0;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

/**
 * Load a real Poly Haven PBR texture pack (WebP preferred, JPG fallback, procedural fallback).
 * @param {string} slug
 * @param {string} fallbackBaseHex
 * @param {string} fallbackSecHex
 * @param {'terrain' | 'stone' | 'wood' | 'roof'} fallbackKind
 * @param {number} [repeat=1]
 */
export async function loadPbrPack(
  slug,
  fallbackBaseHex,
  fallbackSecHex,
  fallbackKind = 'terrain',
  repeat = 1
) {
  const base = `/assets/textures/${slug}`;
  async function tryExt(ext) {
    const [map, normalMap, roughnessMap, aoMap] = await Promise.all([
      loadTextureSafe(`${base}/albedo.${ext}`, true, repeat),
      loadTextureSafe(`${base}/normal.${ext}`, false, repeat),
      loadTextureSafe(`${base}/roughness.${ext}`, false, repeat),
      loadTextureSafe(`${base}/ao.${ext}`, false, repeat),
    ]);
    if (map && normalMap && roughnessMap) {
      return {
        map,
        normalMap,
        roughnessMap,
        aoMap: aoMap ?? roughnessMap,
        ownedTextures: [map, normalMap, roughnessMap, ...(aoMap ? [aoMap] : [])],
      };
    }
    for (const t of [map, normalMap, roughnessMap, aoMap]) t?.dispose?.();
    return null;
  }

  const webp = await tryExt('webp');
  if (webp) return webp;
  const jpg = await tryExt('jpg');
  if (jpg) return jpg;

  const proc = createPbrTexturePair(fallbackBaseHex, fallbackSecHex, fallbackKind, repeat);
  return {
    ...proc,
    ownedTextures: [proc.map, proc.normalMap, proc.roughnessMap, proc.aoMap],
  };
}

/**
 * Load a real Poly Haven 1K .hdr sky and compile it via PMREMGenerator for realistic IBL.
 * Falls back cleanly to our procedural HDRI sky generator if offline or missing.
 * @param {THREE.WebGLRenderer} renderer
 * @param {string} url
 * @param {object} fallbackOpts
 */
export async function loadHdriSky(renderer, url, fallbackOpts) {
  try {
    const hdrTex = await rgbeLoader.loadAsync(url);
    hdrTex.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envTarget = pmrem.fromEquirectangular(hdrTex);
    pmrem.dispose();
    return {
      backgroundTexture: hdrTex,
      envMap: envTarget.texture,
      isRealHdr: true,
      dispose() {
        envTarget.dispose();
        hdrTex.dispose();
      },
    };
  } catch {
    const proc = createHdriSkyEnvironment(renderer, fallbackOpts);
    return { ...proc, isRealHdr: false };
  }
}

/**
 * Normalize a loaded GLB scene so its bottom center sits at (0, 0, 0) and height matches targetMeters,
 * returning flat mesh parts ready for THREE.InstancedMesh!
 * @param {THREE.Object3D} root
 * @param {number} targetHeight
 */
function extractNormalizedParts(root, targetHeight) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.001 ? targetHeight / size.y : 1;
  const shift = new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z);
  const scaleMat = new THREE.Matrix4().makeScale(scale, scale, scale);
  const rootFix = new THREE.Matrix4().multiplyMatrices(scaleMat, shift);

  const parts = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const geo = obj.geometry.clone();
    geo.applyMatrix4(obj.matrixWorld);
    geo.applyMatrix4(rootFix);
    geo.computeBoundingSphere();

    const mat = Array.isArray(obj.material) ? obj.material[0].clone() : obj.material.clone();
    if (mat.isMeshStandardMaterial) {
      mat.envMapIntensity = 0.85;
    }
    parts.push({ geometry: geo, material: mat });
  });
  return parts;
}

/**
 * Load an optimized Draco+WebP .glb prop model from public/assets/models/<slug>.glb.
 * Returns normalized InstancedMesh-ready parts, or null if absent.
 * @param {string} slug
 * @param {number} [targetHeight=1.5]
 */
export async function loadInstancedModelParts(slug, targetHeight = 1.5) {
  const key = `${slug}:${targetHeight}`;
  if (modelTemplateCache.has(key)) return modelTemplateCache.get(key);

  try {
    const gltf = await gltfLoader.loadAsync(`/assets/models/${slug}.glb`);
    const parts = extractNormalizedParts(gltf.scene, targetHeight);
    if (parts.length > 0) {
      modelTemplateCache.set(key, parts);
      return parts;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Dispose a zone's owned asset bundle cleanly when streaming to another place.
 * @param {{ hdri?: { dispose?: () => void }, pbrPacks?: Array<{ ownedTextures?: THREE.Texture[] }> }} bundle
 */
export function disposeZoneAssetBundle(bundle) {
  bundle.hdri?.dispose?.();
  for (const pack of bundle.pbrPacks ?? []) {
    for (const tex of pack.ownedTextures ?? []) {
      tex?.dispose?.();
    }
  }
}
