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

/**
 * Load and cache a rigged character GLB (boy_1..3 or girl_1..3).
 * @param {string} charId
 */
async function loadCharacterGltf(charId) {
  const entry = CHARACTER_ROSTER.find((c) => c.id === charId) ?? CHARACTER_ROSTER[0];
  if (gltfCache.has(entry.id)) return gltfCache.get(entry.id);
  const gltf = await loader.loadAsync(entry.file);
  gltfCache.set(entry.id, gltf);
  return gltf;
}

/**
 * Compute accurate world-space bounding box of a SkinnedMesh hierarchy even when
 * armature nodes carry large scale factors (e.g. Quaternius scale=100, Z-up rotations!).
 * @param {THREE.Object3D} root
 * @returns {THREE.Box3}
 */
function computeAccurateSkinnedBounds(root) {
  root.updateMatrixWorld(true);
  const totalBox = new THREE.Box3();
  const meshBox = new THREE.Box3();
  const tmpVec = new THREE.Vector3();

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    obj.geometry.computeBoundingBox();
    const pos = obj.geometry.attributes.position;
    meshBox.makeEmpty();
    // Sample every vertex (meshes are tiny ~2k-5k verts) transformed by matrixWorld
    for (let i = 0; i < pos.count; i += 1) {
      tmpVec.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      meshBox.expandByPoint(tmpVec);
    }
    totalBox.union(meshBox);
  });

  if (totalBox.isEmpty()) {
    totalBox.setFromObject(root);
  }
  return totalBox;
}

/**
 * Find Idle / Walk / Run clip from an array of embedded GLTF animations.
 * @param {THREE.AnimationClip[]} clips
 * @param {string[]} patterns
 */
function findClip(clips, patterns) {
  for (const pat of patterns) {
    const match = clips.find((c) => c.name.toLowerCase().includes(pat));
    if (match) return match;
  }
  return null;
}

/**
 * Build bone lookup + rest quaternions + inverse parent world quaternions
 * so animations swing cleanly in character-forward space (regardless of Blender bone roll!).
 * @param {THREE.Object3D} root
 */
function buildBoneRig(root) {
  root.updateMatrixWorld(true);
  const byName = {};
  const restQuat = {};
  const restParentWorldInv = {};
  const tmpW = new THREE.Quaternion();

  root.traverse((obj) => {
    if (
      obj.isBone ||
      obj.name.includes('Arm') ||
      obj.name.includes('Leg') ||
      obj.name === 'Torso' ||
      obj.name === 'Head' ||
      obj.name === 'Hips'
    ) {
      byName[obj.name] = obj;
      restQuat[obj.name] = obj.quaternion.clone();
      if (obj.parent) {
        obj.parent.getWorldQuaternion(tmpW);
        restParentWorldInv[obj.name] = tmpW.clone().invert();
      } else {
        restParentWorldInv[obj.name] = new THREE.Quaternion();
      }
    }
  });
  return { byName, restQuat, restParentWorldInv };
}

const tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const tmpWorldDelta = new THREE.Quaternion();
const tmpTargetLocal = new THREE.Quaternion();
const tmpParentWorld = new THREE.Quaternion();

function applyBoneWorldOffset(rig, name, rx = 0, ry = 0, rz = 0, blend = 1) {
  const bone = rig.byName[name];
  const rest = rig.restQuat[name];
  const invParent = rig.restParentWorldInv[name];
  if (!bone || !rest || !invParent) return;
  tmpEuler.set(rx, ry, rz);
  tmpWorldDelta.setFromEuler(tmpEuler);
  tmpParentWorld.copy(invParent).invert();
  tmpTargetLocal.copy(invParent).multiply(tmpWorldDelta).multiply(tmpParentWorld).multiply(rest);
  bone.quaternion.slerp(tmpTargetLocal, Math.min(1, blend));
}

/**
 * Create a GUARANTEED-VISIBLE, rigged, textured, animated 3D humanoid character rig
 * backed 100% by real GLB models in public/assets/characters/ (boy_1..3, girl_1..3).
 * Fixes the invisible SkinnedMesh bug by:
 * - Computing accurate world-space vertex bounds AFTER updateMatrixWorld(true)
 * - Scaling strictly to 1.80 m tall with feet locked precisely at y = 0
 * - Forcing frustumCulled = false on every SkinnedMesh / Mesh
 * - Logging exact errors and falling back to boy_1.glb if another ID fails to fetch
 * @param {string} [initialRole='leader']
 * @param {string} [label='']
 * @param {string} [initialCharId='']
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

  if (label) {
    const nameplate = createTextSprite(label, 'rgba(18,28,38,0.85)', '#ffffff');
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
  let actions = { idle: null, walk: null, run: null };
  let activeActionKey = '';
  let boneRig = null;
  let animPhase = 0;
  let blendWalk = 0;
  let blendRun = 0;

  function clearCurrentModel() {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    actions = { idle: null, walk: null, run: null };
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

    // Crucial: normalize world-space bounding box AFTER full matrixWorld update!
    const box = computeAccurateSkinnedBounds(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetHeight = 1.8;
    const rawHeight = size.y > 0.001 ? size.y : 1.0;
    const scale = targetHeight / rawHeight;

    cloned.scale.setScalar(scale);
    cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    cloned.updateMatrixWorld(true);

    // Guarantee visibility: disable frustum culling on all skinned meshes & refresh materials!
    cloned.traverse((obj) => {
      if (obj.isMesh || obj.isSkinnedMesh) {
        obj.frustumCulled = false;
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.isSkinnedMesh && obj.skeleton) {
          obj.skeleton.update();
        }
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
      actions = {
        idle: idleClip ? mixer.clipAction(idleClip) : null,
        walk: walkClip ? mixer.clipAction(walkClip) : null,
        run: runClip ? mixer.clipAction(runClip) : null,
      };
      const first = actions.idle ?? actions.walk ?? mixer.clipAction(gltf.animations[0]);
      first.play();
      activeActionKey = 'idle';
    } else {
      boneRig = buildBoneRig(cloned);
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

  function setRole(roleId) {
    currentRole = roleId;
    ring.material.color.setHex(ROLE_RING_COLORS[roleId] ?? 0xeab308);
  }

  function setVisible(isVisible) {
    group.visible = Boolean(isVisible);
  }

  function showEmote(text) {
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
    const y = playerState.y ?? 0;
    group.position.set(playerState.x, y, playerState.z);
    group.rotation.y = playerState.yaw;

    const speed = playerState.speed ?? 0;
    const isRunning = speed > 5.6;
    const isWalking = speed > 0.25 && !isRunning;

    if (mixer) {
      const nextKey =
        isRunning && actions.run ? 'run' : isWalking && actions.walk ? 'walk' : 'idle';
      if (nextKey !== activeActionKey && actions[nextKey]) {
        const prev = actions[activeActionKey];
        const next = actions[nextKey];
        next.reset().setEffectiveWeight(1).play();
        if (prev) next.crossFadeFrom(prev, 0.22, false);
        activeActionKey = nextKey;
      }
      if (activeActionKey === 'walk' && actions.walk) {
        actions.walk.timeScale = Math.max(0.75, Math.min(1.45, speed / 4.8));
      } else if (activeActionKey === 'run' && actions.run) {
        actions.run.timeScale = Math.max(0.85, Math.min(1.35, speed / 7.0));
      }
      if (!reducedMotion) mixer.update(dt);
    } else if (boneRig) {
      const targetWalk = isWalking ? 1 : 0;
      const targetRun = isRunning ? 1 : 0;
      const smooth = 1 - Math.exp(-Math.min(dt, 0.1) * 10);
      blendWalk += (targetWalk - blendWalk) * smooth;
      blendRun += (targetRun - blendRun) * smooth;

      const moveBlend = Math.min(1, blendWalk + blendRun);
      const freq = 1 + blendWalk * 6.4 + blendRun * 10.6;
      if (!reducedMotion) animPhase += dt * freq;

      const breath = Math.sin(animPhase * 0.85) * 0.025 * (1 - moveBlend);
      const stride = Math.sin(animPhase) * (0.58 * blendWalk + 0.9 * blendRun);
      const opp = -stride;
      const kneeL = Math.max(0, -Math.sin(animPhase + 0.55)) * (0.62 * blendWalk + 1.05 * blendRun);
      const kneeR = Math.max(0, Math.sin(animPhase + 0.55)) * (0.62 * blendWalk + 1.05 * blendRun);
      const elbowL = 0.15 + Math.max(0, Math.sin(animPhase)) * (0.35 * blendWalk + 0.78 * blendRun);
      const elbowR =
        0.15 + Math.max(0, -Math.sin(animPhase)) * (0.35 * blendWalk + 0.78 * blendRun);

      const alpha = Math.min(1, dt * 14);
      applyBoneWorldOffset(boneRig, 'UpperArm.L', -stride * 0.58, 0, -0.25, alpha);
      applyBoneWorldOffset(boneRig, 'UpperArm.R', -opp * 0.58, 0, 0.25, alpha);
      applyBoneWorldOffset(boneRig, 'LowerArm.L', -elbowL, 0, 0, alpha);
      applyBoneWorldOffset(boneRig, 'LowerArm.R', -elbowR, 0, 0, alpha);

      applyBoneWorldOffset(boneRig, 'UpperLeg.L', -stride * 0.82, 0, 0, alpha);
      applyBoneWorldOffset(boneRig, 'UpperLeg.R', -opp * 0.82, 0, 0, alpha);
      applyBoneWorldOffset(boneRig, 'LowerLeg.L', kneeL * 0.85, 0, 0, alpha);
      applyBoneWorldOffset(boneRig, 'LowerLeg.R', kneeR * 0.85, 0, 0, alpha);

      const lean = 0.05 * blendWalk + 0.16 * blendRun;
      applyBoneWorldOffset(
        boneRig,
        'Torso',
        lean + breath,
        Math.sin(animPhase) * 0.05 * moveBlend,
        0,
        alpha
      );
      applyBoneWorldOffset(boneRig, 'Head', -lean * 0.45 - breath * 0.5, 0, 0, alpha);

      modelHolder.position.y = reducedMotion
        ? 0
        : Math.abs(Math.sin(animPhase)) * (0.04 * blendWalk + 0.09 * blendRun);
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

  function dispose() {
    clearCurrentModel();
  }

  setCharacter(initialCharId || ROLE_DEFAULT_CHARACTER[initialRole] || 'boy_1');
  return { group, setRole, setCharacter, getCharacterId, setVisible, showEmote, update, dispose };
}
