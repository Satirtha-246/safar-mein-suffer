import { describe, expect, it } from 'vitest';
import { ALL_HUBS } from '../src/content/hubs/index.js';
import missions from '../src/content/missions.json' with { type: 'json' };
import rolesV2 from '../src/content/rolesV2.json' with { type: 'json' };
import { ALL_ROLE_IDS } from '../src/game/constants.js';

describe('v2 full game content', () => {
  it('defines all 9 distinct v2 roles matching constants', () => {
    expect(rolesV2.map((r) => r.id).sort()).toEqual([...ALL_ROLE_IDS].sort());
  });

  it('defines one secret mission for each of the 9 roles', () => {
    expect(missions).toHaveLength(9);
    const missionRoles = missions.map((m) => m.role).sort();
    expect(missionRoles).toEqual([...ALL_ROLE_IDS].sort());
  });

  it('defines all 6 destination hubs with all 9 role stations + departure gate inside bounds', () => {
    const ids = ALL_HUBS.map((h) => h.id).sort();
    expect(ids).toEqual(['arunachal', 'darjeeling', 'goa', 'himachal', 'kashmir', 'kerala']);

    for (const hub of ALL_HUBS) {
      const stationRoles = new Set(hub.stations.map((s) => s.role));
      for (const roleId of ALL_ROLE_IDS) {
        expect(stationRoles.has(roleId)).toBe(true);
      }
      expect(stationRoles.has('any')).toBe(true);

      for (const station of hub.stations) {
        expect(Math.abs(station.x)).toBeLessThan(hub.halfExtent);
        expect(Math.abs(station.z)).toBeLessThan(hub.halfExtent);
      }
    }
  });
});
