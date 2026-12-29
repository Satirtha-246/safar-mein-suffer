import * as THREE from 'three';
import { createTextSprite } from './textures.js';

/**
 * Real-world Darjeeling Restricted & Unwanted Danger Zones:
 * Entering any zone triggers a pulsing RED warning banner + 10-second countdown.
 * Failure to return to the safe route before 0s eliminates the player!
 */
export const DARJEELING_RESTRICTED_ZONES = [
  {
    id: 'military-reserve',
    label: 'Military & Forest Reserve',
    reason: 'Strayed into the restricted Military / Forest Reserve.',
    x: 340,
    z: 270,
    radius: 62,
  },
  {
    id: 'tea-factory-interior',
    label: 'Tea Factory Machinery Zone',
    reason: 'Entered the restricted Happy Valley Tea Factory interior.',
    x: 256,
    z: 102,
    radius: 15,
  },
  {
    id: 'rock-garden-cliff',
    label: 'Steep Cliff Drop-Off',
    reason: 'Went off the Rock Garden cliff edge.',
    x: -345,
    z: -335,
    radius: 36,
  },
];

export const RESTRICTED_COUNTDOWN_SEC = 10;
export const SAFE_MAP_LIMIT = 540;

/**
 * Pure check: returns the active restricted zone info if the player is in danger, or null if safe.
 * @param {{ x: number, y?: number, z: number }} pos
 * @param {Array<{ id: string, label: string, reason: string, x: number, z: number, radius: number }>} [zones]
 * @returns {{ id: string, label: string, reason: string } | null}
 */
export function checkRestrictedArea(pos, zones = DARJEELING_RESTRICTED_ZONES) {
  if (Math.abs(pos.x) > SAFE_MAP_LIMIT || Math.abs(pos.z) > SAFE_MAP_LIMIT) {
    return {
      id: 'out-of-bounds',
      label: 'Outside Darjeeling Route',
      reason: 'Strayed far outside the mapped Darjeeling mountain roads.',
    };
  }
  if ((pos.y ?? 0) < -24) {
    return {
      id: 'deep-cliff',
      label: 'Deep Valley Drop-Off',
      reason: 'Fell off a steep Himalayan valley cliff.',
    };
  }
  for (const z of zones) {
    if (Math.hypot(pos.x - z.x, pos.z - z.z) <= z.radius) {
      return { id: z.id, label: z.label, reason: z.reason };
    }
  }
  return null;
}

/**
 * Render translucent red warning rings and overhead signs for every restricted zone.
 * @param {THREE.Scene | THREE.Group} parent
 * @param {(x: number, z: number) => number} sampleHeight
 * @param {Array<{ id: string, label: string, x: number, z: number, radius: number }>} [zones]
 */
export function buildRestrictedZoneVisuals(
  parent,
  sampleHeight,
  zones = DARJEELING_RESTRICTED_ZONES
) {
  for (const z of zones) {
    const gy = sampleHeight(z.x, z.z);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(z.radius - 0.8, z.radius, 48),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(z.x, gy + 0.35, z.z);
    parent.add(ring);

    const sign = createTextSprite(`⛔ ${z.label}`, 'rgba(153, 27, 27, 0.92)', '#fecaca');
    sign.position.set(z.x, gy + 8.5, z.z);
    sign.scale.set(9.5, 2.2, 1);
    parent.add(sign);
  }
}
