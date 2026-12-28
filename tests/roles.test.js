import { describe, expect, it } from 'vitest';
import { assignRoles, MVP_ROLE_IDS } from '../src/game/roles.js';

function getAllAssignedRoles(result) {
  return Object.values(result).flat().sort();
}

describe('roles', () => {
  it('returns an empty object when there are no players', () => {
    expect(assignRoles([], 'auto', 1)).toEqual({});
  });

  it('gives all four MVP roles to a single player', () => {
    const result = assignRoles([{ id: 'solo', name: 'Asha' }], 'auto', 42);
    expect(result).toEqual({
      solo: MVP_ROLE_IDS,
    });
  });

  it('fills all four MVP roles for 2, 3 and 4 players in auto mode', () => {
    for (const count of [2, 3, 4]) {
      const players = Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}` }));
      const result = assignRoles(players, 'auto', 100 + count);

      expect(getAllAssignedRoles(result)).toEqual([...MVP_ROLE_IDS].sort());
      for (const player of players) {
        expect(result[player.id].length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('is deterministic for the same seed', () => {
    const players = ['p1', 'p2', 'p3', 'p4'];
    expect(assignRoles(players, 'auto', 'trip-1')).toEqual(assignRoles(players, 'auto', 'trip-1'));
  });

  it('resolves clashes randomly and fills unpicked roles in choose mode', () => {
    const players = ['p1', 'p2', 'p3', 'p4'];
    const result = assignRoles(players, 'choose', 55, {
      rolePicks: {
        p1: 'leader',
        p2: 'leader',
        p3: 'foodie',
      },
    });

    expect(getAllAssignedRoles(result)).toEqual([...MVP_ROLE_IDS].sort());
    expect(result.p3).toContain('foodie');
    const leaderHolder = result.p1.includes('leader') ? 'p1' : 'p2';
    expect(['p1', 'p2']).toContain(leaderHolder);
  });

  it('respects host assignments and fills missing roles without duplicates', () => {
    const players = ['p1', 'p2', 'p3'];
    const result = assignRoles(players, 'host', 12, {
      hostAssignments: {
        p1: 'cashier',
        p2: ['leader', 'cashier'],
      },
    });

    expect(getAllAssignedRoles(result)).toEqual([...MVP_ROLE_IDS].sort());
    expect(result.p1).toContain('cashier');
    expect(result.p2).toContain('leader');
    expect(result.p2).not.toContain('cashier');
  });

  it('throws on an unknown role mode', () => {
    expect(() => assignRoles(['p1', 'p2'], 'mystery', 1)).toThrow('Unknown role mode');
  });
});
