import { describe, expect, it } from 'vitest';
import minigames from '../src/content/minigames.json' with { type: 'json' };
import { evaluateBargainOffer } from '../src/minigames/bargain.js';
import { evaluatePacking } from '../src/minigames/packing.js';
import { evaluateQuiz } from '../src/minigames/quiz.js';

describe('packing mini-game', () => {
  const dj = minigames.packing.darjeeling;

  it('rewards packing all essentials within maxWeight', () => {
    const essentials = dj.items.filter((i) => i.essential).map((i) => i.id);
    const result = evaluatePacking(dj, essentials);
    expect(result.totalWeight).toBeLessThanOrEqual(dj.maxWeight);
    expect(result.missingLabels).toEqual([]);
    expect(result.effects.fun).toBe(10);
  });

  it('penalizes missing essentials or overpacking', () => {
    const missing = evaluatePacking(dj, ['raincoat']);
    expect(missing.missingLabels.length).toBeGreaterThanOrEqual(2);
    expect(missing.effects.energy).toBeLessThan(0);

    const over = evaluatePacking(
      dj,
      dj.items.map((i) => i.id)
    );
    expect(over.totalWeight).toBeGreaterThan(dj.maxWeight);
    expect(over.effects.energy).toBe(-15);
  });
});

describe('bargain mini-game', () => {
  const dj = minigames.bargain.darjeeling;

  it('counters once on a low offer then walks away on a second low offer', () => {
    const first = evaluateBargainOffer(dj, { turn: 1, lowballCount: 0 }, 400);
    expect(first.done).toBe(false);
    expect(first.status).toBe('counter');

    const second = evaluateBargainOffer(
      dj,
      { turn: first.nextTurn, lowballCount: first.nextLowballCount },
      450
    );
    expect(second.done).toBe(true);
    expect(second.status).toBe('walked-away');
    expect(second.effects?.money).toBe(0);
  });

  it('accepts a fair bargain with a bigger fun bonus than a high offer', () => {
    const great = evaluateBargainOffer(dj, { turn: 1, lowballCount: 0 }, 800);
    const high = evaluateBargainOffer(dj, { turn: 1, lowballCount: 0 }, 1200);
    expect(great.status).toBe('accepted-great');
    expect(great.effects?.money).toBe(-800);
    expect(great.effects?.fun).toBeGreaterThan(high.effects?.fun ?? 0);
  });
});

describe('quiz mini-game', () => {
  const djQuiz = minigames.quiz.darjeeling;

  it('scores full marks, partial marks, and zero correctly', () => {
    const answers = djQuiz.map((q) => q.answerIndex);
    expect(evaluateQuiz(djQuiz, answers).effects.fun).toBe(15);

    const partial = [...answers];
    partial[0] = (partial[0] + 1) % 3;
    expect(evaluateQuiz(djQuiz, partial).correctCount).toBe(2);

    const none = answers.map((a) => (a + 1) % 3);
    expect(evaluateQuiz(djQuiz, none).correctCount).toBe(0);
  });
});
