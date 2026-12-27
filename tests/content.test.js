import { describe, expect, it } from 'vitest';
import roles from '../src/content/roles.json' with { type: 'json' };
import { MVP_ROLE_IDS } from '../src/game/roles.js';

const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

describe('roles content', () => {
  it('defines all four MVP roles with kebab-case IDs and descriptions', () => {
    expect(roles.map((role) => role.id)).toEqual(MVP_ROLE_IDS);

    for (const role of roles) {
      expect(role.id).toMatch(KEBAB_CASE);
      expect(role.name.length).toBeGreaterThan(0);
      expect(role.responsibility.length).toBeGreaterThan(0);
      expect(role.power.length).toBeGreaterThan(0);
      expect(role.weakness.length).toBeGreaterThan(0);
    }
  });
});
