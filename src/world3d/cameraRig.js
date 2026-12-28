import * as THREE from 'three';

/**
 * Portrait-friendly third-person follow camera for big rolling 3D terrain.
 * Extended far plane (480) shows distant mountain valleys & oceans crisply.
 * @param {number} aspect
 */
export function createThirdPersonCamera(aspect) {
  const camera = new THREE.PerspectiveCamera(54, aspect, 0.5, 480);
  let orbitYaw = 0;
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
   * Smoothly follow the player across rolling terrain height (y).
   * @param {{ x: number, y?: number, z: number }} player
   * @param {number} dt
   * @param {boolean} instant
   */
  function update(player, dt, instant = false) {
    const isPortrait = camera.aspect < 0.85;
    const distance = isPortrait ? 14.5 : 11.2;
    const height = isPortrait ? 9.8 : 7.4;
    const py = player.y ?? 0;

    desiredPos.set(
      player.x + Math.sin(orbitYaw) * distance,
      py + height,
      player.z + Math.cos(orbitYaw) * distance
    );

    if (instant) {
      camera.position.copy(desiredPos);
    } else {
      const alpha = 1 - Math.exp(-Math.min(dt, 0.1) * 7.5);
      camera.position.lerp(desiredPos, alpha);
    }

    lookAtPos.set(player.x, py + 1.5, player.z - (isPortrait ? 1.0 : 0.5));
    camera.lookAt(lookAtPos);
  }

  return { camera, setAspect, addOrbit, getOrbitYaw, update };
}
