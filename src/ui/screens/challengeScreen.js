import { canAffordOption } from '../../game/meters.js';

const SLOT_LABELS = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
};

const EFFECT_META = [
  { key: 'money', label: '₹', isCurrency: true },
  { key: 'energy', label: 'Energy', isCurrency: false },
  { key: 'fun', label: 'Fun', isCurrency: false },
  { key: 'friendship', label: 'Friendship', isCurrency: false },
];

/**
 * Format an option's non-zero meter changes as readable text badges.
 * @param {Partial<{ money: number, energy: number, fun: number, friendship: number }>} effects
 * @returns {Array<{ text: string, tone: 'positive' | 'negative' }>}
 */
export function formatEffects(effects = {}) {
  const badges = [];
  for (const meta of EFFECT_META) {
    const value = effects[meta.key] ?? 0;
    if (value === 0) {
      continue;
    }
    const sign = value > 0 ? '+' : '-';
    const absValue = Math.abs(value);
    const text = meta.isCurrency
      ? `${sign}₹${absValue.toLocaleString('en-IN')}`
      : `${sign}${absValue} ${meta.label}`;
    badges.push({ text, tone: value > 0 ? 'positive' : 'negative' });
  }
  return badges;
}

/**
 * Render the challenge card screen for the active day and time slot.
 * @param {{
 *   day: number,
 *   totalDays: number,
 *   slot: 'morning' | 'afternoon' | 'evening',
 *   challenge: {
 *     id: string,
 *     slot: string,
 *     role: string,
 *     placeholderMinigame?: string,
 *     text: string,
 *     options: Array<{ id: string, label: string, effects: Record<string, number> }>
 *   },
 *   roleName: string,
 *   meters: { money: number, energy: number, fun: number, friendship: number },
 *   selectedOption?: { id: string, label: string, effects: Record<string, number> } | null,
 *   selectedOptionId?: string | null,
 *   onSelectOption: (option: { id: string, label: string, effects: Record<string, number> }) => void,
 *   onContinue: () => void,
 *   isFinalStep?: boolean
 * }} params
 * @returns {HTMLElement}
 */
export function renderChallengeScreen({
  day,
  totalDays,
  slot,
  challenge,
  roleName,
  meters,
  selectedOption = null,
  selectedOptionId = null,
  onSelectOption,
  onContinue,
  isFinalStep = false,
}) {
  const card = document.createElement('section');
  card.className = 'card challenge-card';

  const metaRow = document.createElement('div');
  metaRow.className = 'challenge-meta';

  const stepBadge = document.createElement('span');
  stepBadge.className = 'badge badge-slot';
  stepBadge.textContent = `Day ${day}/${totalDays} · ${SLOT_LABELS[slot] ?? slot}`;

  const roleBadge = document.createElement('span');
  roleBadge.className = 'badge badge-role';
  roleBadge.textContent = `Lead: ${roleName}`;

  metaRow.append(stepBadge, roleBadge);

  if (challenge.placeholderMinigame) {
    const miniTag = document.createElement('span');
    miniTag.className = 'badge badge-mini';
    miniTag.textContent = `Mini-game preview: ${challenge.placeholderMinigame}`;
    metaRow.append(miniTag);
  }

  const prompt = document.createElement('h2');
  prompt.className = 'challenge-text';
  prompt.textContent = challenge.text;

  card.append(metaRow, prompt);

  if (selectedOption) {
    const outcomeBox = document.createElement('div');
    outcomeBox.className = 'outcome-box';

    const outcomeHeading = document.createElement('p');
    outcomeHeading.className = 'outcome-heading';
    outcomeHeading.textContent = `You chose: ${selectedOption.label}`;

    const effectsRow = document.createElement('div');
    effectsRow.className = 'effect-list';
    const badges = formatEffects(selectedOption.effects);
    if (badges.length === 0) {
      const neutral = document.createElement('span');
      neutral.className = 'effect-pill effect-neutral';
      neutral.textContent = 'No meter change';
      effectsRow.append(neutral);
    } else {
      for (const badge of badges) {
        const pill = document.createElement('span');
        pill.className = `effect-pill effect-${badge.tone}`;
        pill.textContent = badge.text;
        effectsRow.append(pill);
      }
    }

    const nextButton = document.createElement('button');
    nextButton.type = 'button';
    nextButton.className = 'btn btn-primary';
    nextButton.textContent = isFinalStep ? 'View trip report' : 'Next event';
    nextButton.addEventListener('click', onContinue);

    outcomeBox.append(outcomeHeading, effectsRow, nextButton);
    card.append(outcomeBox);
    return card;
  }

  const optionsList = document.createElement('div');
  optionsList.className = 'options-list';

  for (const option of challenge.options) {
    const affordable = canAffordOption(meters, option);
    const isVoted = selectedOptionId === option.id;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = !affordable
      ? 'option-btn option-btn-disabled'
      : isVoted
        ? 'option-btn option-btn-selected'
        : 'option-btn';
    button.disabled = !affordable;
    if (selectedOptionId !== null) {
      button.setAttribute('aria-pressed', String(isVoted));
    }

    const label = document.createElement('span');
    label.className = 'option-label';
    label.textContent = option.label;
    button.append(label);

    const effectsRow = document.createElement('span');
    effectsRow.className = 'effect-list';
    if (isVoted) {
      const votedTag = document.createElement('span');
      votedTag.className = 'badge badge-slot';
      votedTag.textContent = 'Your vote';
      effectsRow.append(votedTag);
    }
    const badges = formatEffects(option.effects);

    if (!affordable) {
      const lockNote = document.createElement('span');
      lockNote.className = 'effect-pill effect-negative';
      lockNote.textContent = 'Not enough money';
      effectsRow.append(lockNote);
    } else if (badges.length === 0) {
      const freeNote = document.createElement('span');
      freeNote.className = 'effect-pill effect-neutral';
      freeNote.textContent = 'Free';
      effectsRow.append(freeNote);
    } else {
      for (const badge of badges) {
        const pill = document.createElement('span');
        pill.className = `effect-pill effect-${badge.tone}`;
        pill.textContent = badge.text;
        effectsRow.append(pill);
      }
    }

    button.append(effectsRow);
    button.addEventListener('click', () => {
      if (affordable) {
        onSelectOption(option);
      }
    });

    optionsList.append(button);
  }

  card.append(optionsList);
  return card;
}
