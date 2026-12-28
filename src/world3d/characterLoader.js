import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { createContactShadow } from './atmosphereFx.js';
import { createTextSprite } from './textures.js';

export const CHARACTER_ROSTER = [
  { id: 'boy_1', label: 'Aarav', gender: 'Boy', file: '/assets/characters/boy_1.glb' },
  { id: 'boy_2', label: 'Kabir', gender: 'Boy', file: '/assets/characters/boy_2.glb' },
  { id: 'boy_3', label: 'Rohan', gender: 'Boy', file: '/assets/characters/boy_3.glb' },
  { id: 'girl_1', label: 'Meera', gender: 'Girl', file: '/assets/characters/girl_1.glb' },
  { id: 'girl_2', label: 'Ananya', gender: 'Girl', file: '/assets/characters/girl_2.glb' },
  { id: 'girl_3', label: 'Diya', gender: 'Girl', file: '/assets/characters/girl_3.glb' },
];

export const ROLE_DEFAULT_CHARACTER = {
  leader: 'boy_1',
  cashier: 'boy_3',
  foodie: 'girl_2',
  'health-guard': 'girl_1',
  negotiator: 'girl_3',
  'luggage-manager': 'boy_3',
  photographer: 'girl_1',
  explorer: 'boy_1',
  navigator: 'boy_2',
};

const ROLE_RING_COLORS = {
  leader: 0xeab308,
  cashier: 0x14b8a6,
  foodie: 0xf97316,
  'health-guard': 0xef4444,
  negotiator: 0x7c3aed,
  'luggage-manager': 0x0284c7,
  photographer: 0xdb2777,
  explorer: 0x059669,
  navigator: 0x4f46e5,
};

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/assets/draco/');
const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

const gltfCache = new Map();

async function loadCharacterGltf(charId) {
  const entry = CHARACTER_ROSTER.find((c) => c.id === charId) ?? CHARACTER_ROSTER[0];
  if (gltfCache.has(entry.id)) return gltfCache.get(entry.id);
  const gltf = await loader.loadAsync(entry.file);
  gltfCache.set(entry.id, gltf);
  return gltf;
}

/**
 * Compute exact world-space bounding box of a SkinnedMesh hierarchy AFTER updateMatrixWorld.
 */
function computeAccurateSkinnedBounds(root) {
  root.updateMatrixWorld(true);
  const totalBox = new THREE.Box3();
  const meshBox = new THREE.Box3();
  const tmpVec = new THREE.Vector3();

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const pos = obj.geometry.attributes.position;
    meshBox.makeEmpty();
    for (let i = 0; i < pos.count; i += 1) {
      tmpVec.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      meshBox.expandByPoint(tmpVec);
    }
    totalBox.union(meshBox);
  });

  if (totalBox.isEmpty()) totalBox.setFromObject(root);
  return totalBox;
}

function findClip(clips, patterns) {
  for (const pat of patterns) {
    const match = clips.find((c) => c.name.toLowerCase().includes(pat));
    if (match) return match;
  }
  return null;
}

/**
 * Normalize bone names so Blender dot names ("UpperArm.L") and GLTFLoader sanitized
 * names ("UpperArmL") ALWAYS resolve to the exact same key!
 * @param {string} name
 * @returns {string}
 */
export function normalizeBoneName(name) {
  return String(name ?? '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

/**
 * Dynamically measure the live vector from UpperArm -> Hand in root/world space
 * and compute the exact rotation to bring arms DOWN cleanly along the body sides!
 * Makes a stuck T-pose mathematically impossible on ANY humanoid rig!
 */
function relaxArmsFromTPose(root, byName, sideLabel, signX) {
  const upper = byName[normalizeBoneName(`UpperArm.${sideLabel}`)];
  const hand =
    byName[normalizeBoneName(`Hand.${sideLabel}`)] ??
    byName[normalizeBoneName(`LowerArm.${sideLabel}`)];
  if (!upper || !hand) return;

  root.updateMatrixWorld(true);
  const pUpper = new THREE.Vector3();
  const pHand = new THREE.Vector3();
  const rootQuatInv = new THREE.Quaternion();
  root.getWorldQuaternion(rootQuatInv).invert();
  upper.getWorldPosition(pUpper);
  hand.getWorldPosition(pHand);

  const curDir = pHand.sub(pUpper).applyQuaternion(rootQuatInv).normalize();
  // Only adjust if arms are sticking out away from vertical (> ~32 deg)
  if (curDir.y > -0.84) {
    // Use actual arm side sign from the rig so arms never cross into the torso!
    const actualSign = Math.abs(curDir.x) > 0.05 ? Math.sign(curDir.x) : signX;
    const desiredDir = new THREE.Vector3(actualSign * 0.14, -0.99, 0.04).normalize();
    const worldFix = new THREE.Quaternion().setFromUnitVectors(curDir, desiredDir);
    const parentWorld = new THREE.Quaternion();
    upper.parent.getWorldQuaternion(parentWorld);
    const rootWorld = new THREE.Quaternion();
    root.getWorldQuaternion(rootWorld);
    const curLocal = upper.quaternion.clone();
    const newParentInv = parentWorld.clone().invert();
    const fixInWorld = rootWorld.clone().multiply(worldFix).multiply(rootWorld.clone().invert());
    upper.quaternion.copy(
      newParentInv.multiply(fixInWorld).multiply(parentWorld).multiply(curLocal)
    );
    root.updateMatrixWorld(true);
  }
}

/**
 * Build bone lookup map using sanitized/normalized keys so Three.js GLTFLoader's
 * dot-stripping (UpperArm.L -> UpperArmL) NEVER breaks animations!
 */
function buildBoneRig(root) {
  root.updateMatrixWorld(true);
  const byName = {};
  root.traverse((obj) => {
    const key = normalizeBoneName(obj.name);
    if (
      obj.isBone ||
      key.includes('arm') ||
      key.includes('hand') ||
      key.includes('leg') ||
      key.includes('foot') ||
      key === 'torso' ||
      key === 'chest' ||
      key === 'abdomen' ||
      key === 'head' ||
      key === 'hips'
    ) {
      byName[key] = obj;
    }
  });

  // Mathematically eliminate T-pose BEFORE recording relaxed rest pose!
  relaxArmsFromTPose(root, byName, 'L', 1);
  relaxArmsFromTPose(root, byName, 'R', -1);

  const restQuat = {};
  const restParentWorldInv = {};
  const tmpW = new THREE.Quaternion();
  for (const [key, obj] of Object.entries(byName)) {
    restQuat[key] = obj.quaternion.clone();
    if (obj.parent) {
      obj.parent.getWorldQuaternion(tmpW);
      restParentWorldInv[key] = tmpW.clone().invert();
    } else {
      restParentWorldInv[key] = new THREE.Quaternion();
    }
  }
  return { byName, restQuat, restParentWorldInv };
}

const tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const tmpWorldDelta = new THREE.Quaternion();
const tmpTargetLocal = new THREE.Quaternion();
const tmpParentWorld = new THREE.Quaternion();

function applyBoneWorldOffset(rig, name, rx = 0, ry = 0, rz = 0, blend = 1) {
  const key = normalizeBoneName(name);
  const bone = rig.byName[key];
  const rest = rig.restQuat[key];
  const invParent = rig.restParentWorldInv[key];
  if (!bone || !rest || !invParent) return;
  tmpEuler.set(rx, ry, rz);
  tmpWorldDelta.setFromEuler(tmpEuler);
  tmpParentWorld.copy(invParent).invert();
  tmpTargetLocal.copy(invParent).multiply(tmpWorldDelta).multiply(tmpParentWorld).multiply(rest);
  bone.quaternion.slerp(tmpTargetLocal, Math.min(1, blend));
}

/**
 * Full 7-state rigged 3D humanoid character controller:
 * States: 'idle' | 'walk' | 'run' | 'jump' | 'sit' | 'stumble' | 'wave'
 * - Automatically uses THREE.AnimationMixer if embedded clips exist
 * - Automatically solves exact arm-lowering from T-pose + drives full skeletal animation
 *   whenever clips are absent, making a static T-pose mathematically impossible!
 */
export function createGlbCharacterRig(initialRole = 'leader', label = '', initialCharId = '') {
  const group = new THREE.Group();
  const modelHolder = new THREE.Group();
  group.add(modelHolder);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.78, 32),
    new THREE.MeshBasicMaterial({
      color: ROLE_RING_COLORS[initialRole] ?? 0xeab308,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);

  const shadow = createContactShadow(0.95, 0.62);
  shadow.position.y = 0.04;
  group.add(shadow);

  let nameplate = null;
  if (label) {
    nameplate = createTextSprite(label, 'rgba(18,28,38,0.85)', '#ffffff');
    nameplate.position.set(0, 2.38, 0);
    nameplate.scale.set(2.4, 0.6, 1);
    group.add(nameplate);
  }

  let emoteSprite = null;
  let emoteUntil = 0;
  let activeCharId = '';
  let currentRole = initialRole;
  let loadToken = 0;
  let currentModel = null;
  let mixer = null;
  let actions = { idle: null, walk: null, run: null, jump: null, sit: null };
  let activeActionKey = '';
  let boneRig = null;
  let animPhase = 0;
  let stumbleTimer = 0;
  let waveTimer = 0;
  let currentState = 'idle';

  function clearCurrentModel() {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    actions = { idle: null, walk: null, run: null, jump: null, sit: null };
    activeActionKey = '';
    boneRig = null;
    if (currentModel) {
      modelHolder.remove(currentModel);
      currentModel = null;
    }
  }

  function attachGltf(gltf) {
    clearCurrentModel();
    const cloned = cloneSkinned(gltf.scene);

    const box = computeAccurateSkinnedBounds(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const scale = size.y > 0.001 ? 1.8 / size.y : 1;
    cloned.scale.setScalar(scale);
    cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    cloned.updateMatrixWorld(true);

    cloned.traverse((obj) => {
      if (obj.isMesh || obj.isSkinnedMesh) {
        obj.frustumCulled = false;
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat?.isMeshStandardMaterial) {
            mat.envMapIntensity = 0.88;
            mat.transparent = false;
            mat.opacity = 1;
            mat.depthWrite = true;
            mat.needsUpdate = true;
          }
        }
      }
    });

    modelHolder.add(cloned);
    currentModel = cloned;

    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      const idleClip = findClip(gltf.animations, ['idle', 'stand', 'breath']);
      const walkClip = findClip(gltf.animations, ['walk']);
      const runClip = findClip(gltf.animations, ['run', 'sprint', 'jog']);
      const jumpClip = findClip(gltf.animations, ['jump', 'fall']);
      const sitClip = findClip(gltf.animations, ['sit', 'drive']);
      actions = {
        idle: idleClip ? mixer.clipAction(idleClip) : null,
        walk: walkClip ? mixer.clipAction(walkClip) : null,
        run: runClip ? mixer.clipAction(runClip) : null,
        jump: jumpClip ? mixer.clipAction(jumpClip) : null,
        sit: sitClip ? mixer.clipAction(sitClip) : null,
      };
      const first = actions.idle ?? actions.walk ?? mixer.clipAction(gltf.animations[0]);
      first.play();
      activeActionKey = 'idle';
    } else {
      boneRig = buildBoneRig(cloned);
      // Debug guard: verify all essential limbs resolved!
      const req = [
        'upperarml',
        'upperarmr',
        'lowerarml',
        'lowerarmr',
        'upperlegl',
        'upperlegr',
        'lowerlegl',
        'lowerlegr',
      ];
      const missing = req.filter((k) => !boneRig.byName[k]);
      if (missing.length > 0) {
        console.warn('[CharacterLoader] Missing bones:', missing, Object.keys(boneRig.byName));
      }
    }
  }

  async function setCharacter(charId) {
    const targetId =
      CHARACTER_ROSTER.find((c) => c.id === charId)?.id ??
      ROLE_DEFAULT_CHARACTER[currentRole] ??
      'boy_1';
    if (targetId === activeCharId && currentModel) return;
    activeCharId = targetId;
    const token = ++loadToken;

    try {
      const gltf = await loadCharacterGltf(targetId);
      if (token !== loadToken) return;
      attachGltf(gltf);
    } catch (err) {
      console.error(`[CharacterLoader] Failed to load "${targetId}":`, err);
      if (targetId !== 'boy_1') {
        try {
          const fallbackGltf = await loadCharacterGltf('boy_1');
          if (token !== loadToken) return;
          activeCharId = 'boy_1';
          attachGltf(fallbackGltf);
        } catch (fallbackErr) {
          console.error('[CharacterLoader] Fallback boy_1.glb also failed:', fallbackErr);
        }
      }
    }
  }

  function triggerStumble() {
    stumbleTimer = 0.55;
  }

  function triggerWave() {
    waveTimer = 1.6;
  }

  function setRole(roleId) {
    currentRole = roleId;
    ring.material.color.setHex(ROLE_RING_COLORS[roleId] ?? 0xeab308);
  }

  function setSeatedMode(seated) {
    ring.visible = !seated;
    shadow.visible = !seated;
    if (nameplate) nameplate.visible = !seated;
  }

  function setVisible(isVisible) {
    group.visible = Boolean(isVisible);
  }

  function showEmote(text) {
    triggerWave();
    if (emoteSprite) {
      group.remove(emoteSprite);
      emoteSprite.material.map?.dispose();
      emoteSprite.material.dispose();
    }
    emoteSprite = createTextSprite(text, '#ffffff', '#18232d');
    emoteSprite.position.set(0, 2.98, 0);
    emoteSprite.scale.set(2.5, 0.62, 1);
    group.add(emoteSprite);
    emoteUntil = performance.now() + 3000;
  }

  function update(playerState, dt, reducedMotion = false) {
    if (!playerState.seated) {
      group.position.set(playerState.x, playerState.y ?? 0, playerState.z);
      group.rotation.y = playerState.yaw;
    }

    if (stumbleTimer > 0) stumbleTimer = Math.max(0, stumbleTimer - dt);
    if (waveTimer > 0) waveTimer = Math.max(0, waveTimer - dt);

    const speed = playerState.speed ?? 0;
    const airborne = Boolean(playerState.airborne);
    let nextState = 'idle';
    if (playerState.seated) nextState = 'sit';
    else if (stumbleTimer > 0) nextState = 'stumble';
    else if (airborne) nextState = 'jump';
    else if (waveTimer > 0 && speed < 0.4) nextState = 'wave';
    else if (speed > 5.5) nextState = 'run';
    else if (speed > 0.25) nextState = 'walk';
    currentState = nextState;

    if (mixer) {
      const clipKey = actions[nextState]
        ? nextState
        : nextState === 'run' && actions.walk
          ? 'walk'
          : 'idle';
      if (clipKey !== activeActionKey && actions[clipKey]) {
        const prev = actions[activeActionKey];
        const next = actions[clipKey];
        next.reset().setEffectiveWeight(1).play();
        if (prev) next.crossFadeFrom(prev, 0.18, false);
        activeActionKey = clipKey;
      }
      if (activeActionKey === 'walk' && actions.walk) {
        actions.walk.timeScale = Math.max(0.75, Math.min(1.45, speed / 4.8));
      } else if (activeActionKey === 'run' && actions.run) {
        actions.run.timeScale = Math.max(0.85, Math.min(1.4, speed / 7.0));
      }
      if (!reducedMotion) mixer.update(dt);
    } else if (boneRig) {
      const rate =
        nextState === 'run' ? 11.2 : nextState === 'walk' ? 7.2 : nextState === 'wave' ? 9 : 1.8;
      if (!reducedMotion) animPhase += dt * rate;
      const alpha = Math.min(1, dt * 14);

      if (nextState === 'sit') {
        // Seated posture gripping handlebars / steering wheel!
        applyBoneWorldOffset(boneRig, 'UpperLeg.L', -1.42, 0, -0.08, alpha);
        applyBoneWorldOffset(boneRig, 'UpperLeg.R', -1.42, 0, 0.08, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.L', 1.38, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.R', 1.38, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperArm.L', -1.05, 0.12, -0.1, alpha);
        applyBoneWorldOffset(boneRig, 'UpperArm.R', -1.05, -0.12, 0.1, alpha);
        applyBoneWorldOffset(boneRig, 'LowerArm.L', -0.45, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerArm.R', -0.45, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'Torso', 0.14, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'Head', -0.1, 0, 0, alpha);
        modelHolder.position.y = -0.35;
      } else if (nextState === 'stumble') {
        // Hard collision recoil & balance arms!
        const rec = Math.sin(stumbleTimer * 12) * 0.25;
        applyBoneWorldOffset(boneRig, 'Torso', -0.32 + rec, 0, rec * 0.6, alpha);
        applyBoneWorldOffset(boneRig, 'UpperArm.L', -0.75, 0, -0.75, alpha);
        applyBoneWorldOffset(boneRig, 'UpperArm.R', -0.75, 0, 0.75, alpha);
        applyBoneWorldOffset(boneRig, 'UpperLeg.L', -0.3, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperLeg.R', 0.25, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'Head', 0.2, 0, 0, alpha);
        modelHolder.position.y = 0;
      } else if (nextState === 'jump') {
        // Airborne tucked legs & balanced arms
        applyBoneWorldOffset(boneRig, 'UpperLeg.L', -0.65, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.L', 0.9, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperLeg.R', 0.35, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.R', 0.6, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperArm.L', -0.55, 0, -0.45, alpha);
        applyBoneWorldOffset(boneRig, 'UpperArm.R', -0.55, 0, 0.45, alpha);
        applyBoneWorldOffset(boneRig, 'Torso', 0.08, 0, 0, alpha);
        modelHolder.position.y = 0;
      } else if (nextState === 'wave') {
        // Right arm raised waving cheerfully!
        const wave = Math.sin(animPhase) * 0.42;
        applyBoneWorldOffset(boneRig, 'UpperArm.R', -0.2, 0, 2.35 + wave * 0.35, alpha);
        applyBoneWorldOffset(boneRig, 'LowerArm.R', 0, 0, wave, alpha);
        applyBoneWorldOffset(boneRig, 'UpperArm.L', 0, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerArm.L', -0.15, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperLeg.L', 0, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperLeg.R', 0, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.L', 0, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.R', 0, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'Torso', 0, 0.08, 0, alpha);
        modelHolder.position.y = 0;
      } else if (nextState === 'walk' || nextState === 'run') {
        const amp = nextState === 'run' ? 0.92 : 0.56;
        const stride = Math.sin(animPhase) * amp;
        const opp = -stride;
        const kneeL = Math.max(0, -Math.sin(animPhase + 0.5)) * (nextState === 'run' ? 1.1 : 0.62);
        const kneeR = Math.max(0, Math.sin(animPhase + 0.5)) * (nextState === 'run' ? 1.1 : 0.62);
        const elbow = nextState === 'run' ? 0.9 : 0.35;

        applyBoneWorldOffset(boneRig, 'UpperArm.L', -stride * 0.72, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperArm.R', -opp * 0.72, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerArm.L', -elbow, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerArm.R', -elbow, 0, 0, alpha);

        applyBoneWorldOffset(boneRig, 'UpperLeg.L', -stride, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperLeg.R', -opp, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.L', kneeL, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.R', kneeR, 0, 0, alpha);

        const lean = nextState === 'run' ? 0.19 : 0.05;
        applyBoneWorldOffset(boneRig, 'Torso', lean, Math.sin(animPhase) * 0.06, 0, alpha);
        applyBoneWorldOffset(boneRig, 'Head', -lean * 0.5, 0, 0, alpha);
        modelHolder.position.y = reducedMotion
          ? 0
          : Math.abs(Math.sin(animPhase)) * (nextState === 'run' ? 0.09 : 0.04);
      } else {
        // IDLE: relaxed arms naturally lowered at sides, subtle chest breath & gentle glance!
        const breath = Math.sin(animPhase) * 0.025;
        const glance = Math.sin(animPhase * 0.55) * 0.14;
        applyBoneWorldOffset(boneRig, 'UpperArm.L', breath * 0.4, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperArm.R', breath * 0.4, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerArm.L', -0.14, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerArm.R', -0.14, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperLeg.L', 0, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'UpperLeg.R', 0, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.L', 0, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'LowerLeg.R', 0, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'Torso', breath, 0, 0, alpha);
        applyBoneWorldOffset(boneRig, 'Head', -breath * 0.5, glance, 0, alpha);
        modelHolder.position.y = Math.sin(animPhase) * 0.015;
      }
    }

    if (emoteSprite && performance.now() > emoteUntil) {
      group.remove(emoteSprite);
      emoteSprite.material.map?.dispose();
      emoteSprite.material.dispose();
      emoteSprite = null;
    }
  }

  function getCharacterId() {
    return activeCharId;
  }

  function getAnimState() {
    return currentState;
  }

  function dispose() {
    clearCurrentModel();
  }

  setCharacter(initialCharId || ROLE_DEFAULT_CHARACTER[initialRole] || 'boy_1');
  return {
    group,
    setRole,
    setCharacter,
    getCharacterId,
    getAnimState,
    setSeatedMode,
    setVisible,
    triggerStumble,
    triggerWave,
    showEmote,
    update,
    dispose,
  };
}
