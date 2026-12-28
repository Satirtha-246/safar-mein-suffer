import * as THREE from 'three';
import { createTextSprite } from './textures.js';

const ROLE_COLORS = {
  leader: { body: 0xd99a00, accent: 0xffe066, ring: 0xeab308 },
  cashier: { body: 0x0f766e, accent: 0x5eead4, ring: 0x14b8a6 },
  foodie: { body: 0xea580c, accent: 0xfed7aa, ring: 0xf97316 },
  'health-guard': { body: 0xdc2626, accent: 0xffffff, ring: 0xef4444 },
  negotiator: { body: 0x6d28d9, accent: 0xddd6fe, ring: 0x7c3aed },
  'luggage-manager': { body: 0x0369a1, accent: 0xbae6fd, ring: 0x0284c7 },
  photographer: { body: 0xbe185d, accent: 0xfbcfe8, ring: 0xdb2777 },
  explorer: { body: 0x047857, accent: 0xa7f3d0, ring: 0x059669 },
  navigator: { body: 0x4338ca, accent: 0xc7d2fe, ring: 0x4f46e5 },
};

/**
 * Build a stylized low-poly player avatar supporting ALL 9 roles,
 * procedural walk swing, floating nameplate, and smooth emote bubble.
 * @param {string} [initialRole='leader']
 * @param {string} [label='']
 */
export function createAvatarRig(initialRole = 'leader', label = '') {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf3c69f, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x26323d, flatShading: true });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd99a00, flatShading: true });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xffe066, flatShading: true });

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.85, 24),
    new THREE.MeshBasicMaterial({
      color: 0xeab308,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 16),
    new THREE.MeshBasicMaterial({ color: 0x18232d, transparent: true, opacity: 0.25 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.88, 0.44), shirtMat);
  torso.position.y = 1.04;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.52), skinMat);
  head.position.y = 1.78;
  bodyPivot.add(torso, head);

  const eyeGeo = new THREE.BoxGeometry(0.08, 0.09, 0.05);
  const leftEye = new THREE.Mesh(eyeGeo, darkMat);
  leftEye.position.set(-0.13, 1.82, 0.26);
  const rightEye = new THREE.Mesh(eyeGeo, darkMat);
  rightEye.position.set(0.13, 1.82, 0.26);
  bodyPivot.add(leftEye, rightEye);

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

  // Role-specific accessories
  const hat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.58), accentMat);
  hat.position.y = 2.1;
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.3), accentMat);
  backpack.position.set(0, 1.12, -0.35);
  const crossMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.04), crossMat);
  crossV.position.set(0, 1.12, -0.52);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.04), crossMat);
  crossH.position.set(0, 1.12, -0.52);
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.08, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, flatShading: true })
  );
  tray.position.set(0, 0.96, 0.45);
  const cameraProp = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.22, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, flatShading: true })
  );
  cameraProp.position.set(0, 1.18, 0.34);

  bodyPivot.add(hat, backpack, crossV, crossH, tray, cameraProp);

  if (label) {
    const nameplate = createTextSprite(label, 'rgba(24,35,45,0.82)', '#ffffff');
    nameplate.position.set(0, 2.75, 0);
    nameplate.scale.set(2.8, 0.7, 1);
    group.add(nameplate);
  }

  let emoteSprite = null;
  let emoteUntil = 0;

  function showEmote(text) {
    if (emoteSprite) {
      group.remove(emoteSprite);
      emoteSprite.material.map?.dispose();
      emoteSprite.material.dispose();
    }
    emoteSprite = createTextSprite(text, '#ffffff', '#18232d');
    emoteSprite.position.set(0, 3.45, 0);
    emoteSprite.scale.set(2.6, 0.65, 1);
    group.add(emoteSprite);
    emoteUntil = performance.now() + 3000;
  }

  let walkTime = 0;

  function setRole(roleId) {
    const palette = ROLE_COLORS[roleId] ?? ROLE_COLORS.leader;
    shirtMat.color.setHex(palette.body);
    accentMat.color.setHex(palette.accent);
    ring.material.color.setHex(palette.ring);

    crossV.visible = roleId === 'health-guard';
    crossH.visible = roleId === 'health-guard';
    tray.visible = roleId === 'foodie';
    cameraProp.visible = roleId === 'photographer';
    backpack.visible =
      roleId === 'health-guard' ||
      roleId === 'cashier' ||
      roleId === 'luggage-manager' ||
      roleId === 'explorer';
    hat.visible = roleId !== 'cashier' && roleId !== 'photographer';
  }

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

    if (emoteSprite && performance.now() > emoteUntil) {
      group.remove(emoteSprite);
      emoteSprite.material.map?.dispose();
      emoteSprite.material.dispose();
      emoteSprite = null;
    }
  }

  setRole(initialRole);
  return { group, setRole, showEmote, update };
}
