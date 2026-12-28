import { describe, expect, it } from 'vitest';
import roles from '../src/content/roles.json' with { type: 'json' };
import darjeeling from '../src/content/darjeeling.json' with { type: 'json' };
import commonEvents from '../src/content/common.json' with { type: 'json' };
import goa from '../src/content/goa.json' with { type: 'json' };
import rescueChallenges from '../src/content/rescue.json' with { type: 'json' };
import destinations from '../src/content/destinations.json' with { type: 'json' };
import { SLOTS } from '../src/game/events.js';
import { MVP_ROLE_IDS } from '../src/game/roles.js';

const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EFFECT_KEYS = ['money', 'energy', 'fun', 'friendship'];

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

describe('darjeeling content', () => {
  it('contains valid challenges with unique IDs and free options', () => {
    expect(darjeeling.length).toBeGreaterThanOrEqual(5);
    const seenIds = new Set();

    for (const challenge of darjeeling) {
      expect(challenge.id).toMatch(KEBAB_CASE);
      expect(seenIds.has(challenge.id)).toBe(false);
      seenIds.add(challenge.id);

      expect(SLOTS).toContain(challenge.slot);
      expect(MVP_ROLE_IDS).toContain(challenge.role);
      expect(challenge.text.length).toBeGreaterThan(0);
      expect(challenge.options.length).toBeGreaterThanOrEqual(2);

      const optionIds = new Set();
      let hasFreeOption = false;

      for (const option of challenge.options) {
        expect(option.id).toMatch(KEBAB_CASE);
        expect(optionIds.has(option.id)).toBe(false);
        optionIds.add(option.id);
        expect(option.label.length).toBeGreaterThan(0);

        for (const key of EFFECT_KEYS) {
          expect(typeof option.effects[key]).toBe('number');
        }
        if (option.effects.money >= 0) {
          hasFreeOption = true;
        }
      }

      expect(hasFreeOption).toBe(true);
    }
  });

  it('has 9 items balanced evenly (3 morning, 3 afternoon, 3 evening)', () => {
    const counts = { morning: 0, afternoon: 0, evening: 0 };
    for (const challenge of darjeeling) {
      counts[challenge.slot] += 1;
    }

    expect(darjeeling).toHaveLength(9);
    expect(counts).toEqual({ morning: 3, afternoon: 3, evening: 3 });

    const minigameTypes = darjeeling
      .filter((item) => item.slot === 'afternoon')
      .map((item) => item.placeholderMinigame)
      .sort();
    expect(minigameTypes).toEqual(['bargain', 'packing', 'quiz']);
  });
});

describe('destinations content', () => {
  it('defines all 6 trip cards with 2 playable MVP destinations', () => {
    expect(destinations).toHaveLength(6);
    const ids = new Set();

    for (const card of destinations) {
      expect(card.id).toMatch(KEBAB_CASE);
      expect(ids.has(card.id)).toBe(false);
      ids.add(card.id);
      expect(card.name.length).toBeGreaterThan(0);
      expect(typeof card.budget).toBe('number');
      expect(card.budget).toBeGreaterThan(0);
      expect(typeof card.playable).toBe('boolean');
      expect(card.tagline.length).toBeGreaterThan(0);
      expect(card.highlights.length).toBeGreaterThanOrEqual(2);
    }

    const playableIds = destinations
      .filter((card) => card.playable)
      .map((card) => card.id)
      .sort();
    expect(playableIds).toEqual(['darjeeling', 'goa']);
  });
});

describe('goa, common and rescue content', () => {
  it('validates shared events and Goa items with unique IDs and free options', () => {
    const combined = [...commonEvents, ...goa];
    const seenIds = new Set();

    for (const challenge of combined) {
      expect(challenge.id).toMatch(KEBAB_CASE);
      expect(seenIds.has(challenge.id)).toBe(false);
      seenIds.add(challenge.id);
      expect(SLOTS).toContain(challenge.slot);
      expect(MVP_ROLE_IDS).toContain(challenge.role);
      expect(challenge.options.some((opt) => opt.effects.money >= 0)).toBe(true);
    }

    expect(commonEvents).toHaveLength(6);
    expect(goa).toHaveLength(6);
    for (const slot of SLOTS) {
      expect(combined.filter((c) => c.slot === slot).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('defines rescue challenges for both money and energy triggers', () => {
    const triggers = rescueChallenges.map((item) => item.trigger).sort();
    expect(triggers).toEqual(['energy', 'money']);
    for (const item of rescueChallenges) {
      expect(item.id).toMatch(KEBAB_CASE);
      expect(item.options.some((opt) => opt.pass === true)).toBe(true);
      expect(item.options.some((opt) => opt.pass === false)).toBe(true);
    }
  });
});
