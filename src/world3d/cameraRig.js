import * as THREE from 'three';

/**
 * Portrait-friendly third-person follow camera with smooth damping
 * and optional horizontal drag orbit (keeps both avatar and nearby stations in view).
 * @param {number} aspect
 */
export function createThirdPersonCamera(aspect) {
  const camera = new THREE.PerspectiveCamera(52, aspect, 0.5, 160);
  let orbitYaw = 0;
  const targetPos = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();
  const lookAtPos = new THREE.Vector3();

  function setAspect(nextAspect) {
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();
  }

  function addOrbit(deltaRadians) {
    orbitYaw += deltaRadians;
  }

  function getOrbitYaw() {
    return orbitYaw;
  }

  /**
   * Smoothly follow the player from above and behind.
   * Pulls slightly higher/further on narrow portrait phone screens for readability.
   * @param {{ x: number, z: number }} player
   * @param {number} dt
   * @param {boolean} instant
   */
  function update(player, dt, instant = false) {
    const isPortrait = camera.aspect < 0.85;
    const distance = isPortrait ? 13.5 : 10.5;
    const height = isPortrait ? 10.2 : 7.8;

    targetPos.set(player.x, 0, player.z);
    desiredPos.set(
      player.x + Math.sin(orbitYaw) * distance,
      height,
      player.z + Math.cos(orbitYaw) * distance
    );

    if (instant) {
      camera.position.copy(desiredPos);
    } else {
      const alpha = 1 - Math.exp(-Math.min(dt, 0.1) * 7.5);
      camera.position.lerp(desiredPos, alpha);
    }

    lookAtPos.set(targetPos.x, 1.3, targetPos.z - (isPortrait ? 0.8 : 0.4));
    camera.lookAt(lookAtPos);
  }

  return { camera, setAspect, addOrbit, getOrbitYaw, update };
}
