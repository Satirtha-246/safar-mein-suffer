import * as THREE from 'three';
import { applySubsurfaceScattering, createContactShadow } from './atmosphereFx.js';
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
 * Smooth, rounded stylized human avatar using CapsuleGeometry & SphereGeometry
 * (replaces blocky boxes!), with eyes, hair, breathing idle, walk cycle, and
 * swappable accessories for all 9 roles.
 * @param {string} [initialRole='leader']
 * @param {string} [label='']
 */
export function createAvatarRig(initialRole = 'leader', label = '') {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdfb088, roughness: 0.56 });
  applySubsurfaceScattering(skinMat, new THREE.Vector3(0.48, 0.56, -0.67), 0xff8b6b, 0.3);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x26323d, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x231a15, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd99a00, roughness: 0.58 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.45 });

  // Ground ring + soft shadow disc
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.84, 32),
    new THREE.MeshBasicMaterial({
      color: 0xeab308,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);

  const shadow = createContactShadow(0.95, 0.62);
  shadow.position.y = 0.04;
  group.add(shadow);

  // Smooth rounded torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.44, 8, 16), shirtMat);
  torso.position.y = 1.04;
  bodyPivot.add(torso);

  // Smooth sphere head + sculpted hair cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), skinMat);
  head.position.y = 1.76;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.315, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hair.position.y = 1.79;
  bodyPivot.add(head, hair);

  // Glossy eyes with white catchlights
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x121820, roughness: 0.15 });
  const eyeGeo = new THREE.SphereGeometry(0.045, 10, 8);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.1, 1.78, 0.26);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.1, 1.78, 0.26);
  bodyPivot.add(leftEye, rightEye);

  // Smooth capsule limbs
  const legGeo = new THREE.CapsuleGeometry(0.11, 0.36, 6, 12);
  const leftLeg = new THREE.Mesh(legGeo, darkMat);
  leftLeg.position.set(-0.16, 0.38, 0);
  const rightLeg = new THREE.Mesh(legGeo, darkMat);
  rightLeg.position.set(0.16, 0.38, 0);

  const armGeo = new THREE.CapsuleGeometry(0.09, 0.38, 6, 12);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.42, 1.04, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.42, 1.04, 0);
  bodyPivot.add(leftLeg, rightLeg, leftArm, rightArm);

  // Role accessories (rounded hats, backpack, tray, camera)
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.06, 18), accentMat);
  hatBrim.position.y = 2.02;
  const hatCrown = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 10), accentMat);
  hatCrown.scale.set(1, 0.55, 1);
  hatCrown.position.y = 2.06;
  const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.26, 6, 12), accentMat);
  backpack.scale.set(1.15, 1, 0.65);
  backpack.position.set(0, 1.08, -0.34);

  const crossMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.04), crossMat);
  crossV.position.set(0, 1.08, -0.49);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.04), crossMat);
  crossH.position.set(0, 1.08, -0.49);

  const tray = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.25, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 })
  );
  tray.position.set(0, 0.96, 0.44);

  const cameraProp = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.22, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.3 })
  );
  cameraProp.position.set(0, 1.16, 0.34);

  bodyPivot.add(hatBrim, hatCrown, backpack, crossV, crossH, tray, cameraProp);

  group.traverse((obj) => {
    if (obj.isMesh && obj !== ring && obj !== shadow) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  if (label) {
    const nameplate = createTextSprite(label, 'rgba(24,35,45,0.84)', '#ffffff');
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
    hatBrim.visible = roleId === 'leader' || roleId === 'foodie' || roleId === 'explorer';
    hatCrown.visible = hatBrim.visible;
  }

  function update(playerState, dt, reducedMotion = false) {
    const y = playerState.y ?? 0;
    group.position.set(playerState.x, y, playerState.z);
    group.rotation.y = playerState.yaw;

    const moving = (playerState.speed ?? 0) > 0.2;
    if (moving && !reducedMotion) {
      walkTime += dt * (playerState.speed > 6 ? 13 : 9);
      const swing = Math.sin(walkTime) * 0.58;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.78;
      rightArm.rotation.x = swing * 0.78;
      bodyPivot.position.y = Math.abs(Math.sin(walkTime)) * 0.09;
      bodyPivot.rotation.x = playerState.speed > 6 ? 0.14 : 0.05;
    } else {
      leftLeg.rotation.x *= 0.8;
      rightLeg.rotation.x *= 0.8;
      leftArm.rotation.x *= 0.8;
      rightArm.rotation.x *= 0.8;
      bodyPivot.rotation.x *= 0.8;
      bodyPivot.position.y = reducedMotion ? 0 : Math.sin(performance.now() * 0.0025) * 0.025;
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
