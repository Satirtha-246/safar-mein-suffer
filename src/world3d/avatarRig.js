import * as THREE from 'three';

const ROLE_COLORS = {
  leader: { body: 0xd99a00, accent: 0xffe066, ring: 0xeab308 },
  cashier: { body: 0x0f766e, accent: 0x5eead4, ring: 0x14b8a6 },
  foodie: { body: 0xea580c, accent: 0xfed7aa, ring: 0xf97316 },
  'health-guard': { body: 0xdc2626, accent: 0xffffff, ring: 0xef4444 },
};

/**
 * Build a chunky stylized low-poly player avatar with procedural walk swing
 * and swappable role accessories (cap, satchel, momo tray, first-aid kit).
 * @param {string} [initialRole='leader']
 */
export function createAvatarRig(initialRole = 'leader') {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf3c69f, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x26323d, flatShading: true });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd99a00, flatShading: true });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xffe066, flatShading: true });

  // Ground selection ring
  const ringGeo = new THREE.RingGeometry(0.62, 0.85, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xeab308,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  // Blob shadow disc (ultra-cheap on mobile Android)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 16),
    new THREE.MeshBasicMaterial({ color: 0x18232d, transparent: true, opacity: 0.25 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.88, 0.44), shirtMat);
  torso.position.y = 1.04;
  bodyPivot.add(torso);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.52), skinMat);
  head.position.y = 1.78;
  bodyPivot.add(head);

  // Eyes (facing +Z)
  const eyeGeo = new THREE.BoxGeometry(0.08, 0.09, 0.05);
  const leftEye = new THREE.Mesh(eyeGeo, darkMat);
  leftEye.position.set(-0.13, 1.82, 0.26);
  const rightEye = new THREE.Mesh(eyeGeo, darkMat);
  rightEye.position.set(0.13, 1.82, 0.26);
  bodyPivot.add(leftEye, rightEye);

  // Limbs
  const legGeo = new THREE.BoxGeometry(0.24, 0.56, 0.24);
  const leftLeg = new THREE.Mesh(legGeo, darkMat);
  leftLeg.position.set(-0.19, 0.34, 0);
  const rightLeg = new THREE.Mesh(legGeo, darkMat);
  rightLeg.position.set(0.19, 0.34, 0);

  const armGeo = new THREE.BoxGeometry(0.2, 0.62, 0.2);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.48, 1.06, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.48, 1.06, 0);
  bodyPivot.add(leftLeg, rightLeg, leftArm, rightArm);

  // Role accessories container
  const hat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.58), accentMat);
  hat.position.y = 2.1;
  bodyPivot.add(hat);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.54, 0.26), accentMat);
  backpack.position.set(0, 1.12, -0.34);
  bodyPivot.add(backpack);

  // Cross emblem visible for Health Guard
  const crossMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.04), crossMat);
  crossV.position.set(0, 1.12, -0.48);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.04), crossMat);
  crossH.position.set(0, 1.12, -0.48);
  bodyPivot.add(crossV, crossH);

  // Snack tray held in front for Foodie
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.08, 0.38),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, flatShading: true })
  );
  tray.position.set(0, 0.96, 0.44);
  bodyPivot.add(tray);

  let walkTime = 0;

  function setRole(roleId) {
    const palette = ROLE_COLORS[roleId] ?? ROLE_COLORS.leader;
    shirtMat.color.setHex(palette.body);
    accentMat.color.setHex(palette.accent);
    ringMat.color.setHex(palette.ring);

    crossV.visible = roleId === 'health-guard';
    crossH.visible = roleId === 'health-guard';
    tray.visible = roleId === 'foodie';
    backpack.visible = roleId === 'health-guard' || roleId === 'cashier';
    hat.visible = roleId === 'leader' || roleId === 'foodie';
  }

  /**
   * Update avatar transform and procedural walk animation.
   * @param {{ x: number, z: number, yaw: number, speed: number }} playerState
   * @param {number} dt
   * @param {boolean} reducedMotion
   */
  function update(playerState, dt, reducedMotion = false) {
    group.position.set(playerState.x, 0, playerState.z);
    group.rotation.y = playerState.yaw;

    const moving = (playerState.speed ?? 0) > 0.2;
    if (moving && !reducedMotion) {
      walkTime += dt * (playerState.speed > 6 ? 14 : 9.5);
      const swing = Math.sin(walkTime) * 0.55;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.8;
      rightArm.rotation.x = swing * 0.8;
      bodyPivot.position.y = Math.abs(Math.sin(walkTime)) * 0.1;
    } else {
      leftLeg.rotation.x *= 0.78;
      rightLeg.rotation.x *= 0.78;
      leftArm.rotation.x *= 0.78;
      rightArm.rotation.x *= 0.78;
      bodyPivot.position.y *= 0.78;
    }
  }

  setRole(initialRole);
  return { group, setRole, update };
}
