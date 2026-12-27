import { calculateScore } from '../../game/score.js';
import { renderMetersBar } from '../components/metersBar.js';

const SLOT_LABELS = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
};

/**
 * Render the final trip report screen with score, rating, meters, and trip story.
 * @param {{
 *   meters: { money: number, energy: number, fun: number, friendship: number },
 *   startingBudget: number,
 *   history: Array<{ day: number, slot: string, challengeText: string, choiceLabel: string }>,
 *   endedEarlyReason?: string | null,
 *   onPlayAgain: () => void
 * }} params
 * @returns {HTMLElement}
 */
export function renderReportScreen({
  meters,
  startingBudget,
  history,
  endedEarlyReason = null,
  onPlayAgain,
}) {
  const result = calculateScore({
    meters,
    startingBudget,
    challengesCompleted: history.length,
  });

  const card = document.createElement('section');
  card.className = 'card report-card';

  const badge = document.createElement('span');
  badge.className = 'badge badge-slot';
  badge.textContent = endedEarlyReason ? 'Trip ended early' : 'Trip complete';

  const title = document.createElement('h1');
  title.className = 'report-title';
  title.textContent = result.rating;

  const scoreBox = document.createElement('div');
  scoreBox.className = 'score-box';

  const scoreValue = document.createElement('span');
  scoreValue.className = 'score-value';
  scoreValue.textContent = String(result.score);

  const scoreCaption = document.createElement('span');
  scoreCaption.className = 'score-caption';
  scoreCaption.textContent = `Avg meters ${result.averageMeters} + ${result.challengeBonus} challenge bonus`;

  scoreBox.append(scoreValue, scoreCaption);
  card.append(badge, title, scoreBox);

  if (endedEarlyReason) {
    const reason = document.createElement('p');
    reason.className = 'early-end-note';
    reason.textContent = endedEarlyReason;
    card.append(reason);
  }

  card.append(renderMetersBar(meters, startingBudget));

  const storySection = document.createElement('div');
  storySection.className = 'story-section';

  const storyHeading = document.createElement('h2');
  storyHeading.className = 'story-heading';
  storyHeading.textContent = 'Your trip story';
  storySection.append(storyHeading);

  if (history.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'story-empty';
    empty.textContent = 'No events played yet.';
    storySection.append(empty);
  } else {
    const list = document.createElement('ol');
    list.className = 'story-list';
    for (const entry of history) {
      const item = document.createElement('li');
      item.className = 'story-item';

      const meta = document.createElement('span');
      meta.className = 'story-meta';
      meta.textContent = `Day ${entry.day} · ${SLOT_LABELS[entry.slot] ?? entry.slot}`;

      const choice = document.createElement('span');
      choice.className = 'story-choice';
      choice.textContent = entry.choiceLabel;

      item.append(meta, choice);
      list.append(item);
    }
    storySection.append(list);
  }

  const replayBtn = document.createElement('button');
  replayBtn.type = 'button';
  replayBtn.className = 'btn btn-primary';
  replayBtn.textContent = 'Play again';
  replayBtn.addEventListener('click', onPlayAgain);

  card.append(storySection, replayBtn);
  return card;
}
