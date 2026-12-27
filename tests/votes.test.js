import { describe, expect, it } from 'vitest';
import { resolveVote, tallyVotes } from '../src/game/votes.js';

describe('votes', () => {
  it('tallies only valid options', () => {
    expect(tallyVotes({ u1: 'a', u2: 'b', u3: 'a', u4: 'invalid' }, ['a', 'b', 'c'])).toEqual({
      a: 2,
      b: 1,
      c: 0,
    });
  });

  it('picks a clear majority winner', () => {
    const result = resolveVote({
      votesByUid: { u1: 'darjeeling', u2: 'darjeeling', u3: 'goa' },
      validOptionIds: ['darjeeling', 'goa'],
      seed: 10,
    });

    expect(result).toEqual({
      winner: 'darjeeling',
      wasTie: false,
      brokenBy: 'majority',
    });
  });

  it('breaks journey ties using the Leader choice when tied', () => {
    const result = resolveVote({
      votesByUid: { u1: 'jeep', u2: 'train', u3: 'jeep', u4: 'train' },
      validOptionIds: ['jeep', 'train', 'walk'],
      leaderUid: 'u2',
      seed: 10,
    });

    expect(result).toEqual({
      winner: 'train',
      wasTie: true,
      brokenBy: 'leader',
    });
  });

  it('breaks ties randomly when there is no leader vote in the tied set', () => {
    const resultA = resolveVote({
      votesByUid: { u1: 'darjeeling', u2: 'goa' },
      validOptionIds: ['darjeeling', 'goa'],
      seed: 'same-seed',
    });
    const resultB = resolveVote({
      votesByUid: { u1: 'darjeeling', u2: 'goa' },
      validOptionIds: ['darjeeling', 'goa'],
      seed: 'same-seed',
    });

    expect(resultA.wasTie).toBe(true);
    expect(resultA.brokenBy).toBe('random');
    expect(['darjeeling', 'goa']).toContain(resultA.winner);
    expect(resultA).toEqual(resultB);
  });

  it('picks randomly when nobody voted', () => {
    const result = resolveVote({
      votesByUid: {},
      validOptionIds: ['darjeeling', 'goa'],
      seed: 42,
    });

    expect(result.brokenBy).toBe('random');
    expect(['darjeeling', 'goa']).toContain(result.winner);
  });
});
