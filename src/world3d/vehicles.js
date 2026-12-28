import * as THREE from 'three';
import { createContactShadow } from './atmosphereFx.js';

export const VEHICLE_SPECS = {
  bike: {
    id: 'bike',
    name: 'Himalayan Bike',
    rentalCost: 500,
    maxSpeed: 22,
    reverseSpeed: -5,
    accel: 16,
    brake: 24,
    turnRate: 2.35,
    radius: 1.15,
    hillTorque: 0.72,
    seatY: 1.15,
  },
  suv: {
    id: 'suv',
    name: 'Hill SUV / Taxi',
    rentalCost: 900,
    maxSpeed: 19,
    reverseSpeed: -6,
    accel: 12,
    brake: 22,
    turnRate: 1.85,
    radius: 2.4,
    hillTorque: 0.85,
    seatY: 1.65,
  },
};

/**
 * Build a detailed drivable Indian Mountain Bike (Royal Enfield Himalayan style)
 * OR Hill SUV / Taxi (Bolero / Sumo style) with headlights, spinning wheels & shadows!
 * @param {'bike' | 'suv'} type
 */
export function buildDrivableVehicle(type = 'suv') {
  const group = new THREE.Group();
  const wheels = [];

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.9 });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.82,
    roughness: 0.22,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7ec8e8,
    metalness: 0.72,
    roughness: 0.1,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  function makeWheel(x, z, r, w) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r, w, 10, 20), tireMat);
    tire.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 1.1, 12),
      chromeMat
    );
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    wg.position.set(x, r + w * 0.5, z);
    wheels.push(wg);
    return wg;
  }

  if (type === 'bike') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      metalness: 0.55,
      roughness: 0.35,
    });
    const tankMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      metalness: 0.35,
      roughness: 0.32,
    });
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 6, 12), tankMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 1.02, 0.15);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.65), frameMat);
    chassis.position.set(0, 0.66, 0);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.8), tireMat);
    seat.position.set(0, 0.92, -0.42);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 8), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.28, 0.65);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), headMat);
    head.position.set(0, 1.1, 0.92);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.08), tailMat);
    tail.position.set(0, 0.88, -0.95);

    group.add(
      chassis,
      tank,
      seat,
      handlebar,
      head,
      tail,
      makeWheel(0, 0.82, 0.36, 0.09),
      makeWheel(0, -0.82, 0.36, 0.09),
      createContactShadow(1.6, 0.56)
    );
  } else {
    // Hill SUV / Darjeeling Taxi (Bolero / Sumo style with roof luggage rack!)
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.28,
      roughness: 0.35,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.4,
    });

    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.95, 4.5), bodyMat);
    lower.position.y = 0.95;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.19, 0.18, 4.54), stripeMat);
    stripe.position.y = 0.88;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.92, 2.95), bodyMat);
    cabin.position.set(0, 1.84, -0.35);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 0.08), glassMat);
    windshield.position.set(0, 1.84, 1.15);
    windshield.rotation.x = -0.18;

    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 2.4), chromeMat);
    rack.position.set(0, 2.38, -0.35);

    const headL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), headMat);
    headL.position.set(-0.75, 0.95, 2.26);
    const headR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), headMat);
    headR.position.set(0.75, 0.95, 2.26);
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.08), tailMat);
    tailL.position.set(-0.78, 0.98, -2.26);
    const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.08), tailMat);
    tailR.position.set(0.78, 0.98, -2.26);

    group.add(
      lower,
      stripe,
      cabin,
      windshield,
      rack,
      headL,
      headR,
      tailL,
      tailR,
      makeWheel(-1.05, 1.38, 0.44, 0.14),
      makeWheel(1.05, 1.38, 0.44, 0.14),
      makeWheel(-1.05, -1.38, 0.44, 0.14),
      makeWheel(1.05, -1.38, 0.44, 0.14),
      createContactShadow(3.1, 0.62)
    );
  }

  group.traverse((c) => {
    if (c.isMesh && c.renderOrder !== 1) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  // Subtle headlight beam glow cones
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff5c0,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(type === 'bike' ? 1.6 : 2.8, 12, 12, 1, true),
    beamMat
  );
  beam.rotation.x = Math.PI / 2;
  beam.position.set(0, type === 'bike' ? 0.9 : 0.85, type === 'bike' ? 7 : 8.2);
  group.add(beam);

  return { group, wheels, spec: VEHICLE_SPECS[type] ?? VEHICLE_SPECS.suv };
}

/**
 * Step realistic vehicle driving physics with hill-climb torque, slope pitch/roll,
 * steering proportional to speed, braking, and wheel spinning!
 * @param {{ x: number, y: number, z: number, yaw: number, speed: number, owned: boolean }} state
 * @param {{ throttle: number, steer: number, brake: boolean }} input
 * @param {typeof VEHICLE_SPECS.suv} spec
 * @param {number} dt
 * @param {(x: number, z: number) => number} sampleHeight
 * @param {(x: number, z: number, radius: number) => { x: number, z: number }} resolveCol
 */
export function stepVehiclePhysics(state, input, spec, dt, sampleHeight, resolveCol) {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const { x, z } = state;
  let { yaw, speed } = state;

  // Slope gradient ahead determines hill-climb torque vs downhill assist
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  const hHere = sampleHeight(x, z);
  const hAhead = sampleHeight(x + fwdX * 2.0, z + fwdZ * 2.0);
  const slopeGrade = (hAhead - hHere) / 2.0; // positive = uphill

  if (input.throttle > 0.05) {
    const torqueMult = slopeGrade > 0 ? Math.max(0.45, spec.hillTorque - slopeGrade * 0.6) : 1.05;
    speed += spec.accel * input.throttle * torqueMult * safeDt;
  } else if (input.throttle < -0.05) {
    if (speed > 0.5) speed -= spec.brake * safeDt;
    else speed += spec.accel * 0.55 * input.throttle * safeDt;
  } else {
    // Natural rolling friction + gravity drift on slopes
    speed *= Math.exp(-safeDt * 1.45);
    speed -= slopeGrade * 6.5 * safeDt;
  }

  if (input.brake) {
    speed *= Math.exp(-safeDt * 6.5);
  }

  speed = Math.max(spec.reverseSpeed, Math.min(spec.maxSpeed, speed));

  // Steering scales smoothly with speed (cannot spin in place)
  const steerFactor = Math.min(1, Math.abs(speed) / 4.2) * (speed >= 0 ? 1 : -1);
  yaw += input.steer * spec.turnRate * steerFactor * safeDt;

  const nx = x + Math.sin(yaw) * speed * safeDt;
  const nz = z + Math.cos(yaw) * speed * safeDt;
  const col = resolveCol(nx, nz, spec.radius);
  const blocked = Math.hypot(col.x - nx, col.z - nz) > 0.08;
  if (blocked) speed *= 0.35;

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
  };
}
