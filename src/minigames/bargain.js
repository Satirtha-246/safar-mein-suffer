/**
 * Evaluate a single bargaining offer against the seller's rules.
 * Pure helper tested directly with Vitest.
 * @param {{
 *   askingPrice: number,
 *   minAcceptPrice: number,
 *   fairPrice: number,
 *   maxTurns: number
 * }} config
 * @param {{ turn: number, lowballCount: number }} state
 * @param {number} offer
 * @returns {{
 *   done: boolean,
 *   status: 'accepted-great' | 'accepted-fair' | 'counter' | 'walked-away',
 *   message: string,
 *   nextTurn: number,
 *   nextLowballCount: number,
 *   effects?: { money: number, energy: number, fun: number, friendship: number }
 * }}
 */
export function evaluateBargainOffer(config, state, offer) {
  const numericOffer = Math.max(0, Math.round(Number(offer) || 0));
  const nextTurn = state.turn + 1;

  if (numericOffer < config.minAcceptPrice) {
    const nextLowballCount = state.lowballCount + 1;
    if (nextLowballCount >= 2 || nextTurn > config.maxTurns) {
      return {
        done: true,
        status: 'walked-away',
        message: 'Too low! The seller walked away.',
        nextTurn,
        nextLowballCount,
        effects: { money: 0, energy: -10, fun: -5, friendship: 0 },
      };
    }
    return {
      done: false,
      status: 'counter',
      message: `Seller frowns: "₹${numericOffer} is too low! Come closer to ₹${config.fairPrice}."`,
      nextTurn,
      nextLowballCount,
    };
  }

  if (numericOffer <= config.fairPrice) {
    return {
      done: true,
      status: 'accepted-great',
      message: `Deal at ₹${numericOffer}! Great bargaining.`,
      nextTurn,
      nextLowballCount: state.lowballCount,
      effects: { money: -numericOffer, energy: 0, fun: 12, friendship: 8 },
    };
  }

  return {
    done: true,
    status: 'accepted-fair',
    message: `Seller smiles and accepts ₹${numericOffer}!`,
    nextTurn,
    nextLowballCount: state.lowballCount,
    effects: { money: -numericOffer, energy: 0, fun: 5, friendship: 2 },
  };
}

/**
 * Render the 3-turn Bargaining mini-game.
 * @param {{
 *   config: {
 *     itemName: string,
 *     askingPrice: number,
 *     minAcceptPrice: number,
 *     fairPrice: number,
 *     maxTurns: number,
 *     presets: number[]
 *   },
 *   maxBudget: number,
 *   onComplete: (result: { id: string, label: string, effects: Record<string, number> }) => void
 * }} params
 * @returns {HTMLElement}
 */
export function renderBargainGame({ config, maxBudget, onComplete }) {
  let state = { turn: 1, lowballCount: 0 };

  const card = document.createElement('section');
  card.className = 'card minigame-card anim-pop-in';

  const badge = document.createElement('span');
  badge.className = 'badge badge-mini';
  badge.textContent = `Bargaining · ${config.maxTurns} turns`;

  const title = document.createElement('h2');
  title.className = 'challenge-text';
  title.textContent = `${config.itemName} — Asking ₹${config.askingPrice.toLocaleString('en-IN')}`;

  const feedback = document.createElement('p');
  feedback.className = 'bargain-feedback';
  feedback.textContent = `Turn 1 of ${config.maxTurns}. Tap an offer to bargain!`;

  const optionsGrid = document.createElement('div');
  optionsGrid.className = 'bargain-grid';

  for (const preset of config.presets) {
    const affordable = preset <= maxBudget;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = affordable ? 'option-btn bargain-btn' : 'option-btn option-btn-disabled';
    btn.disabled = !affordable;
    btn.textContent = affordable
      ? `Offer ₹${preset.toLocaleString('en-IN')}`
      : `₹${preset.toLocaleString('en-IN')} (over budget)`;

    btn.addEventListener('click', () => {
      const outcome = evaluateBargainOffer(config, state, preset);
      state = { turn: outcome.nextTurn, lowballCount: outcome.nextLowballCount };
      feedback.textContent = outcome.message;

      if (outcome.done && outcome.effects) {
        onComplete({
          id: `bargain-${outcome.status}`,
          label: `${config.itemName}: ${outcome.message}`,
          effects: outcome.effects,
        });
      } else {
        badge.textContent = `Bargaining · Turn ${state.turn}/${config.maxTurns}`;
      }
    });
    optionsGrid.append(btn);
  }

  const walkBtn = document.createElement('button');
  walkBtn.type = 'button';
  walkBtn.className = 'btn btn-ghost';
  walkBtn.textContent = 'Walk away (₹0)';
  walkBtn.addEventListener('click', () => {
    onComplete({
      id: 'bargain-skip',
      label: `Walked away from ${config.itemName} without spending.`,
      effects: { money: 0, energy: -5, fun: -5, friendship: 0 },
    });
  });

  card.append(badge, title, feedback, optionsGrid, walkBtn);
  return card;
}
