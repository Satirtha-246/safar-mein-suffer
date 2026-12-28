import * as THREE from 'three';

/**
 * Create a mobile-friendly Three.js WebGLRenderer with DPR cap, resize handling,
 * and webglcontextlost protection.
 * @param {HTMLElement} container
 * @param {{ lowQuality?: boolean, onContextLost?: () => void }} [options={}]
 */
export function createManagedRenderer(container, options = {}) {
  const maxDpr = options.lowQuality ? 1 : 1.5;
  const renderer = new THREE.WebGLRenderer({
    antialias: !options.lowQuality,
    powerPreference: 'default',
    alpha: false,
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const canvas = renderer.domElement;
  canvas.className = 'world-canvas';
  canvas.setAttribute('aria-label', '3D Darjeeling trip scene');
  container.replaceChildren(canvas);

  function resize() {
    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);
    renderer.setSize(width, height, false);
    return { width, height, aspect: width / height };
  }

  function handleContextLost(event) {
    event.preventDefault();
    if (options.onContextLost) {
      options.onContextLost();
    }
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
 * Safely dispose geometries and materials across an entire Object3D hierarchy.
 * @param {THREE.Object3D} root
 */
export function disposeSceneResources(root) {
  root.traverse((obj) => {
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((mat) => mat.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}
