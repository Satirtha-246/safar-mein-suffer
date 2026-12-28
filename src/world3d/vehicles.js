import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createContactShadow } from './atmosphereFx.js';

export const VEHICLE_SPECS = {
  bike: {
    id: 'bike',
    name: 'Himalayan Bike',
    modelUrl: '/assets/models/vehicles/bike.glb',
    targetLength: 2.85,
    rentalCost: 500,
    maxSpeed: 24,
    reverseSpeed: -5,
    accel: 17,
    brake: 26,
    turnRate: 2.45,
    radius: 1.15,
    hillTorque: 0.78,
    // Exact measured saddle offset: rider butt (Hips ~0.89 m) sits flush on bike seat (~0.82 m, z=-0.38)!
    seatOffset: new THREE.Vector3(0, -0.07, -0.38),
    hideDriver: false,
  },
  suv: {
    id: 'suv',
    name: 'Hill SUV / Taxi',
    modelUrl: '/assets/models/vehicles/suv_yellow.glb',
    targetLength: 4.5,
    rentalCost: 900,
    maxSpeed: 20,
    reverseSpeed: -6,
    accel: 13,
    brake: 24,
    turnRate: 1.9,
    radius: 2.3,
    hillTorque: 0.88,
    seatOffset: new THREE.Vector3(0.45, 0.9, 0.2),
    hideDriver: true,
  },
};

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/assets/draco/');
const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);
const vehicleCache = new Map();

async function loadVehicleGltf(url) {
  if (vehicleCache.has(url)) return vehicleCache.get(url);
  const gltf = await loader.loadAsync(url);
  vehicleCache.set(url, gltf);
  return gltf;
}

/**
 * Build a REAL textured CC0 .glb vehicle (Kenney yellow Hill SUV/Taxi or Mountain Bike)
 * with:
 * - Separate rotating wheel meshes & steering front wheels / motorcycle fork
 * - Chassis suspension pivot (pitch on accel/brake, roll on cornering!)
 * - Toggleable REAL THREE.SpotLight headlights (L key!) — NO ugly daytime yellow triangles!
 * - Contact AO shadow disc underneath tires
 * @param {'bike' | 'suv'} type
 */
export function buildDrivableVehicle(type = 'suv') {
  const spec = VEHICLE_SPECS[type] ?? VEHICLE_SPECS.suv;
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const shadow = createContactShadow(type === 'bike' ? 1.5 : 2.9, 0.6);
  shadow.position.y = 0.04;
  group.add(shadow);

  // Subtle emissive headlight lenses + real toggleable SpotLight (OFF in bright daylight!)
  const headLampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe8a3,
    emissiveIntensity: 0.25,
    roughness: 0.15,
  });
  const lensGeo = new THREE.SphereGeometry(type === 'bike' ? 0.09 : 0.11, 8, 8);
  const lenses = [];
  if (type === 'bike') {
    const l = new THREE.Mesh(lensGeo, headLampMat);
    l.position.set(0, 0.96, 0.88);
    bodyPivot.add(l);
    lenses.push(l);
  } else {
    for (const sx of [-0.66, 0.66]) {
      const l = new THREE.Mesh(lensGeo, headLampMat);
      l.position.set(sx, 0.82, 2.12);
      bodyPivot.add(l);
      lenses.push(l);
    }
  }

  const headLight = new THREE.SpotLight(0xfff1c4, 0, 38, Math.PI / 5, 0.5, 1.4);
  headLight.position.set(0, 0.95, type === 'bike' ? 0.95 : 2.15);
  headLight.target.position.set(0, 0.1, 16);
  bodyPivot.add(headLight, headLight.target);

  const wheels = [];
  const frontSteers = [];
  let chassisNode = null;
  let lightsOn = false;

  // Load real CC0 GLB asynchronously into bodyPivot!
  loadVehicleGltf(spec.modelUrl)
    .then((gltf) => {
      const model = gltf.scene.clone(true);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxHoriz = Math.max(size.x, size.z, 0.1);
      const scale = spec.targetLength / maxHoriz;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

      model.traverse((obj) => {
        const lower = (obj.name || '').toLowerCase();
        if (lower.includes('wheel')) {
          wheels.push(obj);
          if (lower.includes('front')) frontSteers.push(obj);
        } else if (lower === 'fork') {
          frontSteers.push(obj);
        } else if (lower === 'body') {
          chassisNode = obj;
        }
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
        }
      });

      bodyPivot.add(model);
    })
    .catch((err) => {
      console.error(`[VehicleLoader] Failed to load ${spec.modelUrl}:`, err);
    });

  function setHeadlights(on) {
    lightsOn = Boolean(on);
    headLight.intensity = lightsOn ? 18 : 0;
    headLampMat.emissiveIntensity = lightsOn ? 2.4 : 0.25;
  }

  function toggleHeadlights() {
    setHeadlights(!lightsOn);
    return lightsOn;
  }

  function updateVisuals(state, steerInput, dt) {
    group.position.set(state.x, state.y, state.z);
    group.rotation.order = 'YXZ';
    group.rotation.y = state.yaw;
    group.rotation.x = -(state.pitch ?? 0) * 0.72;

    // Spin wheels proportionally to speed
    for (const w of wheels) {
      w.rotation.x += state.speed * dt * 2.4;
    }
    // Turn front wheels / motorcycle fork visibly when steering!
    const targetSteer = steerInput * 0.42;
    for (const fw of frontSteers) {
      fw.rotation.y += (targetSteer - fw.rotation.y) * Math.min(1, dt * 12);
    }

    // Chassis suspension pitch (dive on brake / squat on accel) & corner roll!
    const targetRoll =
      -steerInput * Math.min(1, Math.abs(state.speed) / 14) * (type === 'bike' ? 0.24 : 0.08);
    const targetPitch = (state.accelDelta ?? 0) * -0.025;
    bodyPivot.rotation.z += (targetRoll - bodyPivot.rotation.z) * Math.min(1, dt * 9);
    bodyPivot.rotation.x += (targetPitch - bodyPivot.rotation.x) * Math.min(1, dt * 9);
    if (chassisNode) {
      chassisNode.position.y =
        Math.sin(performance.now() * 0.02) * (Math.abs(state.speed) > 1 ? 0.008 : 0);
    }
  }

  return { group, seatMount: bodyPivot, spec, setHeadlights, toggleHeadlights, updateVisuals };
}

/**
 * Step realistic driving physics: smooth acceleration curves, hill-climb torque,
 * braking, reverse, handbrake drift, and collision bounce feedback!
 */
export function stepVehiclePhysics(state, input, spec, dt, sampleHeight, resolveCol) {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const { x, z } = state;
  let { yaw, speed } = state;
  const prevSpeed = speed;

  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  const hHere = sampleHeight(x, z);
  const hAhead = sampleHeight(x + fwdX * 2.0, z + fwdZ * 2.0);
  const slopeGrade = (hAhead - hHere) / 2.0;

  if (input.throttle > 0.05) {
    const torqueMult = slopeGrade > 0 ? Math.max(0.45, spec.hillTorque - slopeGrade * 0.65) : 1.08;
    speed += spec.accel * input.throttle * torqueMult * safeDt;
  } else if (input.throttle < -0.05) {
    if (speed > 0.5) speed -= spec.brake * safeDt;
    else speed += spec.accel * 0.55 * input.throttle * safeDt;
  } else {
    speed *= Math.exp(-safeDt * 1.45);
    speed -= slopeGrade * 6.5 * safeDt;
  }

  const drifting = Boolean(input.brake && Math.abs(speed) > 5);
  if (input.brake) {
    speed *= Math.exp(-safeDt * (drifting ? 3.2 : 6.8));
  }

  speed = Math.max(spec.reverseSpeed, Math.min(spec.maxSpeed, speed));

  const steerMult = drifting ? 1.42 : 1.0;
  const steerFactor = Math.min(1, Math.abs(speed) / 4.2) * (speed >= 0 ? 1 : -1) * steerMult;
  yaw += input.steer * spec.turnRate * steerFactor * safeDt;

  const nx = x + Math.sin(yaw) * speed * safeDt;
  const nz = z + Math.cos(yaw) * speed * safeDt;
  const col = resolveCol(nx, nz, spec.radius);
  const pushDist = Math.hypot(col.x - nx, col.z - nz);
  const collided = pushDist > 0.14 && Math.abs(speed) > 3.5;
  if (pushDist > 0.08) {
    speed *= -0.22; // gentle physical bounce on impact!
  }

  const finalY = sampleHeight(col.x, col.z);
  const pitch = Math.atan2(
    sampleHeight(col.x + Math.sin(yaw) * 1.8, col.z + Math.cos(yaw) * 1.8) - finalY,
    1.8
  );

  return {
    ...state,
    x: col.x,
    y: finalY,
    z: col.z,
    yaw,
    speed,
    pitch,
    drifting,
    collided,
    accelDelta: (speed - prevSpeed) / safeDt,
  };
}
