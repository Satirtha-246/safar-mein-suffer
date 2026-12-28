/**
 * Score the destination quiz from the number of correct answers.
 * Pure helper tested directly with Vitest.
 * @param {Array<{ answerIndex: number }>} questions
 * @param {number[]} selectedIndices
 * @returns {{
 *   correctCount: number,
 *   total: number,
 *   label: string,
 *   effects: { money: number, energy: number, fun: number, friendship: number }
 * }}
 */
export function evaluateQuiz(questions, selectedIndices) {
  let correctCount = 0;
  for (let i = 0; i < questions.length; i += 1) {
    if (selectedIndices[i] === questions[i].answerIndex) {
      correctCount += 1;
    }
  }

  if (correctCount === questions.length) {
    return {
      correctCount,
      total: questions.length,
      label: `Quiz ace! ${correctCount}/${questions.length} correct.`,
      effects: { money: 0, energy: 5, fun: 15, friendship: 10 },
    };
  }

  if (correctCount > 0) {
    return {
      correctCount,
      total: questions.length,
      label: `Got ${correctCount}/${questions.length} trivia questions right!`,
      effects: { money: 0, energy: 0, fun: 10, friendship: 5 },
    };
  }

  return {
    correctCount,
    total: questions.length,
    label: `0/${questions.length} right — good laughs anyway!`,
    effects: { money: 0, energy: -5, fun: 0, friendship: 0 },
  };
}

/**
 * Render the destination trivia quiz mini-game.
 * @param {{
 *   questions: Array<{ id: string, question: string, options: string[], answerIndex: number }>,
 *   destinationName: string,
 *   onComplete: (result: { id: string, label: string, effects: Record<string, number> }) => void
 * }} params
 * @returns {HTMLElement}
 */
export function renderQuizGame({ questions, destinationName, onComplete }) {
  let index = 0;
  /** @type {number[]} */
  const answers = [];

  const card = document.createElement('section');
  card.className = 'card minigame-card anim-pop-in';

  function drawQuestion() {
    const q = questions[index];
    const badge = document.createElement('span');
    badge.className = 'badge badge-mini';
    badge.textContent = `${destinationName} Quiz · ${index + 1}/${questions.length}`;

    const prompt = document.createElement('h2');
    prompt.className = 'challenge-text';
    prompt.textContent = q.question;

    const list = document.createElement('div');
    list.className = 'options-list';

    q.options.forEach((optText, optIndex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.textContent = optText;
      btn.addEventListener('click', () => {
        answers.push(optIndex);
        if (index < questions.length - 1) {
          index += 1;
          drawQuestion();
        } else {
          const result = evaluateQuiz(questions, answers);
          onComplete({
            id: 'quiz-result',
            label: result.label,
            effects: result.effects,
          });
        }
      });
      list.append(btn);
    });

    card.replaceChildren(badge, prompt, list);
  }

  drawQuestion();
  return card;
}
