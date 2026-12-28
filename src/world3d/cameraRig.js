import * as THREE from 'three';

/**
 * Spring-Arm 3rd-Person Follow Camera (Free Fire / BGMI / GTA style):
 * - Unrestricted 360° horizontal orbit + smooth vertical pitch
 * - Gentle auto-align behind the moving vehicle/character (paused while dragging!)
 * - Dynamic speed-reactive FOV (56° walk -> 66° sprint / fast driving!)
 * - Terrain clearance guard so camera never clips underground
 * - Trauma-based camera shake on collisions & hard landings!
 */
export function createThirdPersonCamera(aspect, sampleHeight = () => 0) {
  const baseFov = 56;
  const camera = new THREE.PerspectiveCamera(baseFov, aspect, 0.35, 1600);
  let orbitYaw = 0;
  let orbitPitch = 0.28;
  let zoomDistance = aspect < 0.85 ? 8.4 : 7.0;
  let lastYawDelta = 0;
  let lastPitchDelta = 0;
  let userDragCooldown = 0;
  let trauma = 0;

  const desiredPos = new THREE.Vector3();
  const lookAtPos = new THREE.Vector3();
  const rightVec = new THREE.Vector3();

  const MIN_PITCH = -0.2;
  const MAX_PITCH = 1.05;
  const MIN_ZOOM = 4.6;
  const MAX_ZOOM = 15.5;

  function setAspect(nextAspect) {
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();
  }

  function addOrbit(deltaYaw, deltaPitch = 0) {
    orbitYaw += deltaYaw;
    orbitPitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, orbitPitch + deltaPitch));
    lastYawDelta += deltaYaw;
    lastPitchDelta += deltaPitch;
    userDragCooldown = 1.4;
  }

  function addZoom(delta) {
    zoomDistance = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoomDistance + delta));
  }

  function addShake(amount) {
    trauma = Math.min(1, trauma + amount);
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

  function update(player, dt, instant = false, opts = {}) {
    const safeDt = Math.min(0.1, Math.max(0.001, dt));
    const isPortrait = camera.aspect < 0.85;
    const py = player.y ?? 0;
    const driving = Boolean(opts.driving);
    const speed = player.speed ?? 0;

    if (userDragCooldown > 0) userDragCooldown = Math.max(0, userDragCooldown - safeDt);

    // Gentle auto-align behind moving vehicle when user isn't dragging the camera
    if (driving && speed > 2.2 && userDragCooldown <= 0) {
      const targetYaw = player.yaw + Math.PI;
      const diff = ((targetYaw - orbitYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      orbitYaw += diff * Math.min(1, safeDt * 2.8);
    }

    // Dynamic FOV widens smoothly when sprinting or driving fast!
    const targetFov = baseFov + Math.min(11, Math.max(0, (speed - 5) * 0.72));
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, safeDt * 6);
      camera.updateProjectionMatrix();
    }

    const activeZoom = driving ? Math.max(zoomDistance, isPortrait ? 10.6 : 9.2) : zoomDistance;
    const pivotY = py + (driving ? 2.1 : isPortrait ? 1.85 : 1.75);
    const shoulderOffset = driving ? 0 : isPortrait ? 0.45 : 0.72;

    const horizDist = Math.cos(orbitPitch) * activeZoom;
    const vertOffset = Math.sin(orbitPitch) * activeZoom;
    rightVec.set(Math.cos(orbitYaw), 0, -Math.sin(orbitYaw));

    desiredPos.set(
      player.x + Math.sin(orbitYaw) * horizDist + rightVec.x * shoulderOffset,
      pivotY + vertOffset,
      player.z + Math.cos(orbitYaw) * horizDist + rightVec.z * shoulderOffset
    );

    // Spring-arm ground collision guard (never clips underground!)
    const groundAtCam = sampleHeight(desiredPos.x, desiredPos.z);
    if (desiredPos.y < groundAtCam + 1.0) {
      desiredPos.y = groundAtCam + 1.0;
    }

    if (instant) {
      camera.position.copy(desiredPos);
    } else {
      const alpha = 1 - Math.exp(-safeDt * (driving ? 10 : 14));
      camera.position.lerp(desiredPos, alpha);
    }

    // Trauma-based camera shake on collisions / hard landings!
    if (trauma > 0.01) {
      const shake = trauma * trauma * 0.42;
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      trauma = Math.max(0, trauma - safeDt * 2.4);
    }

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
    addShake,
    getOrbitYaw,
    getOrbitPitch,
    consumeTurnVelocity,
    update,
  };
}
