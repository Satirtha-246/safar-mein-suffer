import * as THREE from 'three';

/**
 * Create a crisp, high-clarity Three.js WebGLRenderer with soft PCF shadows,
 * anti-aliasing, DPR up to 2.0 (sharp on Retina/modern phones, capped to protect RAM),
 * and webglcontextlost recovery.
 * @param {HTMLElement} container
 * @param {{ lowQuality?: boolean, onContextLost?: () => void }} [options={}]
 */
export function createManagedRenderer(container, options = {}) {
  const maxDpr = options.lowQuality ? 1 : 2;
  const renderer = new THREE.WebGLRenderer({
    antialias: !options.lowQuality,
    powerPreference: 'high-performance',
    alpha: false,
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  if (!options.lowQuality) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const canvas = renderer.domElement;
  canvas.className = 'world-canvas';
  canvas.setAttribute('aria-label', '3D Safar-Mein-Suffer world scene');
  container.replaceChildren(canvas);

  function resize() {
    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);
    renderer.setSize(width, height, false);
    return { width, height, aspect: width / height };
  }

  function handleContextLost(event) {
    event.preventDefault();
    options.onContextLost?.();
  }

  canvas.addEventListener('webglcontextlost', handleContextLost);
  const initialSize = resize();

  function dispose() {
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    renderer.dispose();
    if (canvas.parentNode === container) {
      container.removeChild(canvas);
    }
  }

  return { renderer, canvas, resize, initialSize, dispose };
}

/**
 * Safely dispose geometries, materials, and textures across a Three.js hierarchy.
 * @param {THREE.Object3D} root
 */
export function disposeSceneResources(root) {
  root.traverse((obj) => {
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (mat.map && !mat.map.userData?.shared) mat.map.dispose?.();
        if (mat.normalMap && !mat.normalMap.userData?.shared) mat.normalMap.dispose?.();
        if (mat.roughnessMap && !mat.roughnessMap.userData?.shared) mat.roughnessMap.dispose?.();
        if (mat.aoMap && !mat.aoMap.userData?.shared) mat.aoMap.dispose?.();
        if (mat.bumpMap && !mat.bumpMap.userData?.shared) mat.bumpMap.dispose?.();
        mat.dispose?.();
      }
    }
  });
}
