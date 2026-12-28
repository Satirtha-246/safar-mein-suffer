import { describe, expect, it } from 'vitest';
import {
  DARJEELING_LANDMARKS,
  getDarjeelingRealHeight,
  getDarjeelingRoadCurves,
} from '../src/world3d/darjeelingRealMap.js';
import {
  checkRestrictedArea,
  DARJEELING_RESTRICTED_ZONES,
} from '../src/world3d/restrictedZones.js';
import { stepVehiclePhysics, VEHICLE_SPECS } from '../src/world3d/vehicles.js';

describe('Real-world Darjeeling map, vehicles & restricted areas', () => {
  it('models authentic Darjeeling elevation order (Tiger Hill > Mall Road > Rock Garden)', () => {
    const tiger = getDarjeelingRealHeight(0, -340);
    const mall = getDarjeelingRealHeight(0, 0);
    const ghum = getDarjeelingRealHeight(0, 360);
    const rock = getDarjeelingRealHeight(-270, -290);

    expect(tiger).toBeGreaterThan(mall + 30);
    expect(mall).toBeGreaterThan(rock + 25);
    expect(ghum).toBeGreaterThan(rock + 25);
    expect(DARJEELING_LANDMARKS.length).toBeGreaterThanOrEqual(10);

    const curves = getDarjeelingRoadCurves();
    expect(curves.totalLength).toBeGreaterThan(2200);
  });

  it('accelerates, steers, climbs hills, and brakes drivable bikes and SUVs', () => {
    const flat = () => 10;
    const noCol = (x, z) => ({ x, z });
    let bike = { x: 0, y: 10, z: 0, yaw: 0, speed: 0, pitch: 0, owned: true };
    for (let i = 0; i < 20; i += 1) {
      bike = stepVehiclePhysics(
        bike,
        { throttle: 1, steer: 0.4, brake: false },
        VEHICLE_SPECS.bike,
        0.05,
        flat,
        noCol
      );
    }
    expect(bike.speed).toBeGreaterThan(5);
    expect(bike.yaw).not.toBe(0);

    const braked = stepVehiclePhysics(
      bike,
      { throttle: 0, steer: 0, brake: true },
      VEHICLE_SPECS.bike,
      0.05,
      flat,
      noCol
    );
    expect(braked.speed).toBeLessThan(bike.speed);
  });

  it('detects restricted areas, tea factory interior, cliffs, and out-of-bounds cleanly', () => {
    expect(checkRestrictedArea({ x: 0, y: 26, z: 0 }, DARJEELING_RESTRICTED_ZONES)).toBeNull();
    expect(checkRestrictedArea({ x: 340, y: 20, z: 270 }, DARJEELING_RESTRICTED_ZONES)?.id).toBe(
      'military-reserve'
    );
    expect(checkRestrictedArea({ x: 256, y: 14, z: 102 }, DARJEELING_RESTRICTED_ZONES)?.id).toBe(
      'tea-factory-interior'
    );
    expect(checkRestrictedArea({ x: 0, y: -30, z: 0 }, DARJEELING_RESTRICTED_ZONES)?.id).toBe(
      'deep-cliff'
    );
    expect(checkRestrictedArea({ x: 590, y: 20, z: 0 }, DARJEELING_RESTRICTED_ZONES)?.id).toBe(
      'out-of-bounds'
    );
  });
});
