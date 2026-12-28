import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

/**
 * Optionally load an external compressed .glb model placed in public/assets/models/.
 * Falls back cleanly to null when no external file is present so procedural
 * PBR assets render immediately with zero errors or large downloads.
 * @param {string} url
 * @returns {Promise<import('three').Group | null>}
 */
export async function tryLoadGlb(url) {
  try {
    const gltf = await loader.loadAsync(url);
    return gltf.scene ?? null;
  } catch {
    return null;
  }
}
