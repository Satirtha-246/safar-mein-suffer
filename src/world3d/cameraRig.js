import * as THREE from 'three';

/**
 * Free Fire / BGMI style 360° over-the-shoulder third-person orbit camera!
 * - Full 360° horizontal yaw (unrestricted)
 * - Smooth vertical pitch (-0.22 rad low look-up to +1.05 rad aerial view)
 * - Right-shoulder offset so the player stands slightly left-of-center with a clear sightline
 * - Scroll/pinch zoom distance (4.8 m to 14.5 m)
 * - Terrain height clearance guard so the camera never clips underground!
 * @param {number} aspect
 * @param {(x: number, z: number) => number} [sampleHeight]
 */
export function createThirdPersonCamera(aspect, sampleHeight = () => 0) {
  const camera = new THREE.PerspectiveCamera(58, aspect, 0.35, 1600);
  let orbitYaw = 0; // radians, unrestricted full 360°
  let orbitPitch = 0.28; // radians, positive looks down from behind player
  let zoomDistance = aspect < 0.85 ? 8.2 : 6.8;
  let lastYawDelta = 0;
  let lastPitchDelta = 0;

  const desiredPos = new THREE.Vector3();
  const lookAtPos = new THREE.Vector3();
  const rightVec = new THREE.Vector3();

  const MIN_PITCH = -0.22;
  const MAX_PITCH = 1.05;
  const MIN_ZOOM = 4.6;
  const MAX_ZOOM = 14.5;

  function setAspect(nextAspect) {
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();
  }

  /**
   * Orbit camera freely in 360° horizontally and smoothly vertically.
   * @param {number} deltaYaw
   * @param {number} [deltaPitch=0]
   */
  function addOrbit(deltaYaw, deltaPitch = 0) {
    orbitYaw += deltaYaw;
    orbitPitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, orbitPitch + deltaPitch));
    lastYawDelta += deltaYaw;
    lastPitchDelta += deltaPitch;
  }

  function addZoom(delta) {
    zoomDistance = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoomDistance + delta));
  }

  function getOrbitYaw() {
    return orbitYaw;
  }

  function getOrbitPitch() {
    return orbitPitch;
  }

  function consumeTurnVelocity(dt) {
    const safeDt = Math.max(0.008, dt);
    const vx = lastYawDelta / safeDt;
    const vy = lastPitchDelta / safeDt;
    lastYawDelta = 0;
    lastPitchDelta = 0;
    return { vx, vy };
  }

  /**
   * Update camera transform behind player with Free Fire / BGMI shoulder offset
   * and ground-clearance guard against rolling terrain hills.
   * @param {{ x: number, y?: number, z: number }} player
   * @param {number} dt
   * @param {boolean} [instant=false]
   */
  function update(player, dt, instant = false) {
    const isPortrait = camera.aspect < 0.85;
    const py = player.y ?? 0;
    const pivotY = py + (isPortrait ? 1.85 : 1.75);
    const shoulderOffset = isPortrait ? 0.45 : 0.72;

    const horizDist = Math.cos(orbitPitch) * zoomDistance;
    const vertOffset = Math.sin(orbitPitch) * zoomDistance;

    // Right vector relative to camera yaw for over-the-shoulder framing
    rightVec.set(Math.cos(orbitYaw), 0, -Math.sin(orbitYaw));

    desiredPos.set(
      player.x + Math.sin(orbitYaw) * horizDist + rightVec.x * shoulderOffset,
      pivotY + vertOffset,
      player.z + Math.cos(orbitYaw) * horizDist + rightVec.z * shoulderOffset
    );

    // Keep camera safely above hills so it never clips under terrain
    const groundAtCam = sampleHeight(desiredPos.x, desiredPos.z);
    if (desiredPos.y < groundAtCam + 0.9) {
      desiredPos.y = groundAtCam + 0.9;
    }

    if (instant) {
      camera.position.copy(desiredPos);
    } else {
      const alpha = 1 - Math.exp(-Math.min(dt, 0.1) * 14);
      camera.position.lerp(desiredPos, alpha);
    }

    // Look slightly ahead past the player's right shoulder for crisp forward aim
    lookAtPos.set(
      player.x + rightVec.x * shoulderOffset * 0.75 - Math.sin(orbitYaw) * 2.2,
      pivotY + 0.1 - Math.sin(orbitPitch) * 1.15,
      player.z + rightVec.z * shoulderOffset * 0.75 - Math.cos(orbitYaw) * 2.2
    );
    camera.lookAt(lookAtPos);
  }

  return {
    camera,
    setAspect,
    addOrbit,
    addZoom,
    getOrbitYaw,
    getOrbitPitch,
    consumeTurnVelocity,
    update,
  };
}
