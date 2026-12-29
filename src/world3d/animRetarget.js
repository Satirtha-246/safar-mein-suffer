import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
let sharedLibPromise = null;

/**
 * Normalize bone names across Blender/GLTF/KayKit/Quaternius conventions
 * (strips dots, underscores, spaces; lowercases).
 * @param {string} name
 * @returns {string}
 */
export function normalizeBoneName(name) {
  return String(name ?? '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

/**
 * Map source KayKit/Universal Animation Library bone names -> target Quaternius character bone keys.
 */
const BONE_MAP = {
  hips: 'hips',
  spine: 'abdomen',
  chest: 'chest',
  head: 'head',
  upperarml: 'upperarml',
  upperarmr: 'upperarmr',
  lowerarml: 'lowerarml',
  lowerarmr: 'lowerarmr',
  handl: 'handl',
  handr: 'handr',
  upperlegl: 'upperlegl',
  upperlegr: 'upperlegr',
  lowerlegl: 'lowerlegl',
  lowerlegr: 'lowerlegr',
  footl: 'footl',
  footr: 'footr',
};

const CLIP_REQUESTS = [
  { state: 'idle', file: 'general', match: ['Idle_A', 'Idle_B'] },
  { state: 'walk', file: 'movement', match: ['Walking_A', 'Walking_B'] },
  { state: 'run', file: 'movement', match: ['Running_A', 'Running_B'] },
  { state: 'jump', file: 'movement', match: ['Jump_Idle', 'Jump_Start'] },
  { state: 'stumble', file: 'general', match: ['Hit_A', 'Hit_B'] },
  { state: 'wave', file: 'general', match: ['Interact'] },
];

/**
 * Load the shared CC0 KayKit/Quaternius mocap animation GLBs ONCE (~638 KB total).
 */
export function loadSharedAnimationLibrary() {
  if (!sharedLibPromise) {
    sharedLibPromise = Promise.all([
      loader.loadAsync('/assets/animations/general.glb'),
      loader.loadAsync('/assets/animations/movement.glb'),
    ])
      .then(([general, movement]) => ({ general, movement }))
      .catch((err) => {
        console.error('[AnimRetarget] Failed to load shared mocap library:', err);
        sharedLibPromise = null;
        return null;
      });
  }
  return sharedLibPromise;
}

/**
 * Collect bone references and rest transforms from a humanoid root.
 */
function captureRestPose(root) {
  root.updateMatrixWorld(true);
  const bones = {};
  const restLocal = {};
  const restWorldInv = {};
  const restParentWorld = {};
  const restParentWorldInv = {};
  const restPos = {};
  const wq = new THREE.Quaternion();

  root.traverse((obj) => {
    const key = normalizeBoneName(obj.name);
    if (!bones[key]) {
      bones[key] = obj;
      restLocal[key] = obj.quaternion.clone();
      restPos[key] = obj.position.clone();
      obj.getWorldQuaternion(wq);
      restWorldInv[key] = wq.clone().invert();
      if (obj.parent) {
        obj.parent.getWorldQuaternion(wq);
        restParentWorld[key] = wq.clone();
        restParentWorldInv[key] = wq.clone().invert();
      } else {
        restParentWorld[key] = new THREE.Quaternion();
        restParentWorldInv[key] = new THREE.Quaternion();
      }
    }
  });
  return { bones, restLocal, restWorldInv, restParentWorld, restParentWorldInv, restPos };
}

/**
 * Retarget a real mocap/hand-keyed THREE.AnimationClip from a source humanoid skeleton
 * onto ANY target humanoid character using world-space rotation deltas!
 * Produces a native THREE.AnimationClip playable directly on THREE.AnimationMixer.
 */
export function retargetAnimationClip(clipName, srcGltf, srcClip, targetRoot, targetRest) {
  const srcRoot = srcGltf.scene;
  const srcRest = captureRestPose(srcRoot);

  // Use a temporary AnimationMixer on the source rig to sample world poses at clean FPS
  const srcMixer = new THREE.AnimationMixer(srcRoot);
  const srcAction = srcMixer.clipAction(srcClip);
  srcAction.reset().play();

  const duration = Math.max(0.2, srcClip.duration);
  const fps = 24;
  const sampleCount = Math.max(4, Math.ceil(duration * fps));
  const times = new Float32Array(sampleCount);

  const pairs = [];
  for (const [srcKey, dstKey] of Object.entries(BONE_MAP)) {
    const sBone = srcRest.bones[srcKey];
    const dBone = targetRest.bones[dstKey];
    if (sBone && dBone) {
      pairs.push({ srcKey, dstKey, sBone, dBone, values: new Float32Array(sampleCount * 4) });
    }
  }

  // Also capture scaled hips Y bob for natural weight & ground contact!
  const srcHips = srcRest.bones.hips;
  const dstHips = targetRest.bones.hips;
  let hipPosValues = null;
  let hipScale = 1;
  if (srcHips && dstHips) {
    srcRoot.updateMatrixWorld(true);
    targetRoot.updateMatrixWorld(true);
    const sw = new THREE.Vector3();
    const dw = new THREE.Vector3();
    srcHips.getWorldPosition(sw);
    dstHips.getWorldPosition(dw);
    hipScale = sw.y > 0.05 ? (dw.y / sw.y) * 0.65 : 1;
    hipPosValues = new Float32Array(sampleCount * 3);
  }

  const curWorld = new THREE.Quaternion();
  const deltaWorld = new THREE.Quaternion();
  const targetLocal = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();

  for (let i = 0; i < sampleCount; i += 1) {
    const t = i === sampleCount - 1 ? duration : (i / (sampleCount - 1)) * duration;
    times[i] = t;
    srcMixer.setTime(t);
    srcRoot.updateMatrixWorld(true);

    for (const p of pairs) {
      p.sBone.getWorldQuaternion(curWorld);
      // World-space rotation delta: curWorld * inv(srcWorldRest)
      deltaWorld.copy(curWorld).multiply(srcRest.restWorldInv[p.srcKey]);
      // Apply onto target's relaxed rest pose:
      // targetLocal = inv(targetParentWorldRest) * deltaWorld * targetParentWorldRest * targetLocalRest
      targetLocal
        .copy(targetRest.restParentWorldInv[p.dstKey])
        .multiply(deltaWorld)
        .multiply(targetRest.restParentWorld[p.dstKey])
        .multiply(targetRest.restLocal[p.dstKey]);

      const idx = i * 4;
      p.values[idx] = targetLocal.x;
      p.values[idx + 1] = targetLocal.y;
      p.values[idx + 2] = targetLocal.z;
      p.values[idx + 3] = targetLocal.w;
    }

    if (hipPosValues && srcHips && dstHips) {
      const sBase = srcRest.restPos.hips;
      const dBase = targetRest.restPos.hips;
      // Preserve target's X/Z base, only add scaled natural vertical bob + tiny sway
      tmpPos.set(
        dBase.x + (srcHips.position.x - sBase.x) * hipScale * 0.35,
        dBase.y + (srcHips.position.y - sBase.y) * hipScale,
        dBase.z
      );
      const pidx = i * 3;
      hipPosValues[pidx] = tmpPos.x;
      hipPosValues[pidx + 1] = tmpPos.y;
      hipPosValues[pidx + 2] = tmpPos.z;
    }
  }

  srcMixer.stopAllAction();
  // Reset source rig cleanly back to rest for future retargets
  for (const [k, b] of Object.entries(srcRest.bones)) {
    b.quaternion.copy(srcRest.restLocal[k]);
    b.position.copy(srcRest.restPos[k]);
  }
  srcRoot.updateMatrixWorld(true);

  const tracks = pairs.map(
    (p) => new THREE.QuaternionKeyframeTrack(`${p.dBone.name}.quaternion`, times, p.values)
  );
  if (hipPosValues && dstHips) {
    tracks.push(new THREE.VectorKeyframeTrack(`${dstHips.name}.position`, times, hipPosValues));
  }

  return new THREE.AnimationClip(clipName, duration, tracks);
}

/**
 * Retarget all 6 core states (idle, walk, run, jump, stumble, wave) onto a target character rig.
 * @param {THREE.Object3D} targetRoot
 * @param {{ bones: any, restLocal: any, restWorldInv: any, restParentWorld: any, restParentWorldInv: any, restPos: any }} targetRest
 * @returns {Promise<Record<string, THREE.AnimationClip>>}
 */
export async function buildRetargetedClipSet(targetRoot, targetRest) {
  const lib = await loadSharedAnimationLibrary();
  if (!lib) return {};

  const out = {};
  for (const req of CLIP_REQUESTS) {
    const srcGltf = lib[req.file];
    const srcClip = req.match
      .map((name) => srcGltf.animations.find((a) => a.name === name))
      .find(Boolean);
    if (srcClip) {
      out[req.state] = retargetAnimationClip(req.state, srcGltf, srcClip, targetRoot, targetRest);
    }
  }
  return out;
}

export { captureRestPose };
