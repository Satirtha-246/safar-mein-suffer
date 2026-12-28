import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { buildRetargetedClipSet, captureRestPose, normalizeBoneName } from './animRetarget.js';
import { createContactShadow } from './atmosphereFx.js';
import { createTextSprite } from './textures.js';

export { normalizeBoneName };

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
 * Align A-pose/T-pose arms naturally downward along the body sides BEFORE recording
 * rest pose for mocap retargeting so Idle_A / Walk / Run NEVER keep raised arms!
 */
function relaxArmsToVertical(root) {
  root.updateMatrixWorld(true);
  const byKey = {};
  root.traverse((obj) => {
    const k = normalizeBoneName(obj.name);
    if (!byKey[k]) byKey[k] = obj;
  });

  const pU = new THREE.Vector3();
  const pH = new THREE.Vector3();
  const rootInv = new THREE.Quaternion();
  const rootW = new THREE.Quaternion();
  const parentW = new THREE.Quaternion();

  for (const side of ['l', 'r']) {
    const upper = byKey[`upperarm${side}`];
    const hand = byKey[`hand${side}`] ?? byKey[`lowerarm${side}`];
    if (!upper || !hand) continue;
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(rootW);
    rootInv.copy(rootW).invert();
    upper.getWorldPosition(pU);
    hand.getWorldPosition(pH);
    const curDir = pH.sub(pU).applyQuaternion(rootInv).normalize();
    if (curDir.y > -0.84) {
      const signX = Math.abs(curDir.x) > 0.05 ? Math.sign(curDir.x) : side === 'l' ? 1 : -1;
      const desired = new THREE.Vector3(signX * 0.14, -0.99, 0.04).normalize();
      const fix = new THREE.Quaternion().setFromUnitVectors(curDir, desired);
      const fixW = rootW.clone().multiply(fix).multiply(rootInv);
      upper.parent.getWorldQuaternion(parentW);
      upper.quaternion.copy(
        parentW.clone().invert().multiply(fixW).multiply(parentW).multiply(upper.quaternion)
      );
      root.updateMatrixWorld(true);
    }
  }
}

/**
 * Create a clean procedural 'sit' AnimationClip tailored for bike riding:
 * hips bent forward 82°, knees bent back 85°, hands forward gripping handlebars!
 */
function buildSeatedClip(rest) {
  const tracks = [];
  const times = new Float32Array([0, 1]);
  const euler = new THREE.Euler();
  const wd = new THREE.Quaternion();
  const local = new THREE.Quaternion();

  const poses = [
    ['upperlegl', -1.35, 0.08, -0.22],
    ['upperlegr', -1.35, -0.08, 0.22],
    ['lowerlegl', 1.42, 0, 0],
    ['lowerlegr', 1.42, 0, 0],
    ['upperarml', -1.08, 0.14, 0.15],
    ['upperarmr', -1.08, -0.14, -0.15],
    ['lowerarml', -0.45, 0, 0],
    ['lowerarmr', -0.45, 0, 0],
    ['torso', 0.22, 0, 0],
    ['chest', 0.08, 0, 0],
    ['head', -0.22, 0, 0],
  ];

  for (const [key, rx, ry, rz] of poses) {
    const bone = rest.bones[key];
    if (!bone) continue;
    euler.set(rx, ry, rz, 'XYZ');
    wd.setFromEuler(euler);
    local
      .copy(rest.restParentWorldInv[key])
      .multiply(wd)
      .multiply(rest.restParentWorld[key])
      .multiply(rest.restLocal[key]);
    const vals = new Float32Array([
      local.x,
      local.y,
      local.z,
      local.w,
      local.x,
      local.y,
      local.z,
      local.w,
    ]);
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, vals));
  }
  return new THREE.AnimationClip('sit', 1, tracks);
}

/**
 * Create a realistic, natural-moving 3D humanoid character rig driven by:
 * - REAL retargeted CC0 mocap/hand-keyed AnimationClips (Idle_A, Walking_A, Running_A,
 *   Jump_Idle, Hit_A, Interact) on THREE.AnimationMixer with smooth crossFadeTo(0.2s)!
 * - Dedicated fitted 'sit' riding clip for motorcycles!
 * - Zero robotic Math.sin() limbs & zero T-poses!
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
  let actions = {};
  let activeActionKey = '';
  let stumbleTimer = 0;
  let waveTimer = 0;
  let currentState = 'idle';

  function clearCurrentModel() {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    actions = {};
    activeActionKey = '';
    if (currentModel) {
      modelHolder.remove(currentModel);
      currentModel = null;
    }
  }

  function playStateAction(stateKey, speed = 0) {
    if (!mixer) return;
    const chosen = actions[stateKey]
      ? stateKey
      : stateKey === 'run' && actions.walk
        ? 'walk'
        : actions.idle
          ? 'idle'
          : Object.keys(actions)[0];
    if (!chosen) return;

    if (chosen !== activeActionKey) {
      const prev = actions[activeActionKey];
      const next = actions[chosen];
      next.reset().setEffectiveWeight(1).play();
      if (prev) next.crossFadeFrom(prev, 0.2, false);
      activeActionKey = chosen;
    }

    if (chosen === 'walk' && actions.walk) {
      actions.walk.timeScale = Math.max(0.75, Math.min(1.45, speed / 4.8));
    } else if (chosen === 'run' && actions.run) {
      actions.run.timeScale = Math.max(0.82, Math.min(1.38, speed / 7.2));
    }
  }

  async function attachGltf(gltf, token) {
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

    // Lower A/T-pose arms BEFORE capturing relaxed rest pose for mocap retargeting!
    if (!gltf.animations || gltf.animations.length === 0) {
      relaxArmsToVertical(cloned);
    }
    const rest = captureRestPose(cloned);
    mixer = new THREE.AnimationMixer(cloned);

    if (gltf.animations && gltf.animations.length > 0) {
      const idleClip = findClip(gltf.animations, ['idle', 'stand']);
      const walkClip = findClip(gltf.animations, ['walk']);
      const runClip = findClip(gltf.animations, ['run', 'sprint']);
      const jumpClip = findClip(gltf.animations, ['jump', 'fall']);
      const sitClip = findClip(gltf.animations, ['sit', 'drive']) ?? buildSeatedClip(rest);
      actions = {
        idle: idleClip ? mixer.clipAction(idleClip) : null,
        walk: walkClip ? mixer.clipAction(walkClip) : null,
        run: runClip ? mixer.clipAction(runClip) : null,
        jump: jumpClip ? mixer.clipAction(jumpClip) : null,
        sit: mixer.clipAction(sitClip),
      };
      playStateAction(currentState);
    } else {
      // Retarget real CC0 mocap AnimationClips (KayKit/Quaternius) onto this skeleton!
      const retargeted = await buildRetargetedClipSet(cloned, rest);
      if (token !== loadToken || currentModel !== cloned) return;

      actions = {};
      for (const [stateKey, clip] of Object.entries(retargeted)) {
        actions[stateKey] = mixer.clipAction(clip);
      }
      actions.sit = mixer.clipAction(buildSeatedClip(rest));
      activeActionKey = '';
      playStateAction(currentState);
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
      await attachGltf(gltf, token);
    } catch (err) {
      console.error(`[CharacterLoader] Failed to load "${targetId}":`, err);
      if (targetId !== 'boy_1') {
        try {
          const fallbackGltf = await loadCharacterGltf('boy_1');
          if (token !== loadToken) return;
          activeCharId = 'boy_1';
          await attachGltf(fallbackGltf, token);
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
    modelHolder.position.y = 0;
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
    let nextState = 'idle';
    if (playerState.seated) nextState = 'sit';
    else if (stumbleTimer > 0) nextState = 'stumble';
    else if (playerState.airborne) nextState = 'jump';
    else if (waveTimer > 0 && speed < 0.4) nextState = 'wave';
    else if (speed > 5.5) nextState = 'run';
    else if (speed > 0.25) nextState = 'walk';
    currentState = nextState;

    if (mixer) {
      playStateAction(nextState, speed);
      if (!reducedMotion) mixer.update(dt);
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
