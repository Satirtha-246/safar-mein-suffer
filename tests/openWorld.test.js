import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOVEMENT_CONFIG } from '../src/game/constants.js';
import { SpatialColliderGrid } from '../src/world3d/collision.js';
import { getZoneRoadCurves, getZoneTerrainHeight } from '../src/world3d/openWorldTerrain.js';
import {
  getZoneConfig,
  OPEN_WORLD_HALF_EXTENT,
  ZONE_CONFIGS,
  ZONE_ORDER,
} from '../src/world3d/zones/zoneConfig.js';

describe('6-place 10-minute open-world configuration', () => {
  it('defines all 6 connected destinations with valid ring links and existing GLB/HDRI files', () => {
    expect(ZONE_ORDER).toHaveLength(6);
    for (const id of ZONE_ORDER) {
      const cfg = getZoneConfig(id);
      expect(cfg.id).toBe(id);
      expect(ZONE_CONFIGS[cfg.nextZoneId]).toBeDefined();
      expect(ZONE_CONFIGS[cfg.prevZoneId]).toBeDefined();
      expect(fs.existsSync(path.resolve('public', cfg.hdri.slice(1)))).toBe(true);

      const slugs = [
        ...cfg.models.trees,
        ...cfg.models.bushes,
        ...cfg.models.groundPlants,
        ...cfg.models.rocks,
        ...cfg.models.buildings,
        cfg.models.stationHall,
        cfg.models.tower,
        cfg.models.viewpoint,
        ...cfg.models.stalls,
        cfg.models.tent,
        cfg.models.lamp,
        cfg.models.fence,
        cfg.models.bench,
        cfg.models.sign,
        ...cfg.models.boats,
        ...cfg.models.props,
      ].filter(Boolean);
      for (const slug of slugs) {
        const glbPath = path.resolve('public/assets/models', `${slug}.glb`);
        expect(fs.existsSync(glbPath), `Missing GLB: ${glbPath}`).toBe(true);
      }
    }
  });

  it('ships all 6 distinct rigged boy/girl character GLBs, vehicle GLBs, and mocap animations on disk', () => {
    for (const id of ['boy_1', 'boy_2', 'boy_3', 'girl_1', 'girl_2', 'girl_3']) {
      expect(fs.existsSync(path.resolve('public/assets/characters', `${id}.glb`))).toBe(true);
    }
    for (const v of ['bike.glb', 'suv_yellow.glb', 'suv_green.glb']) {
      expect(fs.existsSync(path.resolve('public/assets/models/vehicles', v))).toBe(true);
    }
    for (const a of ['general.glb', 'movement.glb']) {
      expect(fs.existsSync(path.resolve('public/assets/animations', a))).toBe(true);
    }
  });

  it('produces ~3 km winding loop roads (~9-11 min walk at baseSpeed) for all 6 places', () => {
    for (const id of ZONE_ORDER) {
      const { loopLength } = getZoneRoadCurves(id);
      const minutes = loopLength / (MOVEMENT_CONFIG.baseSpeed * 60);
      expect(loopLength).toBeGreaterThan(2200);
      expect(loopLength).toBeLessThan(4400);
      expect(minutes).toBeGreaterThan(7);
      expect(minutes).toBeLessThan(15);
      expect(Number.isFinite(getZoneTerrainHeight(0, 0, id))).toBe(true);
    }
  });

  it('resolves collisions in SpatialColliderGrid and clamps within world bounds', () => {
    const grid = new SpatialColliderGrid(24, OPEN_WORLD_HALF_EXTENT);
    grid.addCircle(10, 10, 4);
    expect(grid.isClear(10, 10, 1)).toBe(false);
    expect(grid.isClear(40, 40, 1)).toBe(true);

    const pushed = grid.resolve(11, 10, MOVEMENT_CONFIG.playerRadius);
    expect(Math.hypot(pushed.x - 10, pushed.z - 10)).toBeGreaterThanOrEqual(4.5);

    const clamped = grid.resolve(999, -999, MOVEMENT_CONFIG.playerRadius);
    expect(clamped.x).toBeLessThan(OPEN_WORLD_HALF_EXTENT);
    expect(clamped.z).toBeGreaterThan(-OPEN_WORLD_HALF_EXTENT);
  });
});
