/**
 * Evaluate the selected packing items against essentials and weight limit.
 * Pure helper tested directly with Vitest.
 * @param {{
 *   maxWeight: number,
 *   items: Array<{ id: string, label: string, weight: number, essential: boolean }>
 * }} config
 * @param {string[]} selectedIds
 * @returns {{
 *   totalWeight: number,
 *   packedEssentials: number,
 *   totalEssentials: number,
 *   missingLabels: string[],
 *   label: string,
 *   effects: { money: number, energy: number, fun: number, friendship: number }
 * }}
 */
export function evaluatePacking(config, selectedIds) {
  const selected = new Set(selectedIds);
  const pickedItems = config.items.filter((item) => selected.has(item.id));
  const totalWeight = pickedItems.reduce((sum, item) => sum + item.weight, 0);

  const essentials = config.items.filter((item) => item.essential);
  const missing = essentials.filter((item) => !selected.has(item.id));
  const packedEssentials = essentials.length - missing.length;

  if (totalWeight > config.maxWeight) {
    return {
      totalWeight,
      packedEssentials,
      totalEssentials: essentials.length,
      missingLabels: missing.map((item) => item.label),
      label: `Overpacked (${totalWeight}/${config.maxWeight} kg) — heavy bags!`,
      effects: { money: 0, energy: -15, fun: -5, friendship: -5 },
    };
  }

  if (missing.length === 0) {
    return {
      totalWeight,
      packedEssentials,
      totalEssentials: essentials.length,
      missingLabels: [],
      label: 'Packed every essential within the weight limit!',
      effects: { money: 0, energy: 10, fun: 10, friendship: 10 },
    };
  }

  if (missing.length === 1) {
    return {
      totalWeight,
      packedEssentials,
      totalEssentials: essentials.length,
      missingLabels: missing.map((item) => item.label),
      label: `Forgot ${missing[0].label}, otherwise well packed.`,
      effects: { money: 0, energy: -5, fun: 5, friendship: 0 },
    };
  }

  return {
    totalWeight,
    packedEssentials,
    totalEssentials: essentials.length,
    missingLabels: missing.map((item) => item.label),
    label: `Missed ${missing.length} essentials (${missing.map((m) => m.label).join(', ')}).`,
    effects: { money: 0, energy: -12, fun: -5, friendship: -5 },
  };
}

/**
 * Render the interactive Packing mini-game inside a challenge card.
 * @param {{
 *   config: {
 *     title: string,
 *     maxWeight: number,
 *     items: Array<{ id: string, label: string, weight: number, essential: boolean }>
 *   },
 *   onComplete: (result: { id: string, label: string, effects: Record<string, number> }) => void
 * }} params
 * @returns {HTMLElement}
 */
export function renderPackingGame({ config, onComplete }) {
  const selectedIds = new Set();

  const card = document.createElement('section');
  card.className = 'card minigame-card anim-pop-in';

  const badge = document.createElement('span');
  badge.className = 'badge badge-mini';
  badge.textContent = 'Packing mini-game';

  const title = document.createElement('h2');
  title.className = 'challenge-text';
  title.textContent = config.title;

  const weightRow = document.createElement('div');
  weightRow.className = 'weight-meter';

  const weightLabel = document.createElement('span');
  weightLabel.className = 'weight-label';

  const track = document.createElement('div');
  track.className = 'meter-track';
  const fill = document.createElement('div');
  fill.className = 'meter-fill meter-fill-pack';
  track.append(fill);
  weightRow.append(weightLabel, track);

  const grid = document.createElement('div');
  grid.className = 'pack-grid';

  const submitBtn = document.createElement('button');
  submitBtn.type = 'button';
  submitBtn.className = 'btn btn-primary';
  submitBtn.textContent = 'Zip backpack & finish';

  function refresh() {
    let currentWeight = 0;
    for (const item of config.items) {
      if (selectedIds.has(item.id)) {
        currentWeight += item.weight;
      }
    }

    weightLabel.textContent = `Weight: ${currentWeight} / ${config.maxWeight} kg`;
    const pct = Math.min(100, Math.round((currentWeight / config.maxWeight) * 100));
    fill.style.width = `${pct}%`;

    const buttons = grid.querySelectorAll('button');
    buttons.forEach((btn, idx) => {
      const item = config.items[idx];
      const active = selectedIds.has(item.id);
      const wouldExceed = !active && currentWeight + item.weight > config.maxWeight;
      btn.classList.toggle('pack-item-active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.disabled = wouldExceed;
    });
  }

  for (const item of config.items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pack-item-btn';

    const name = document.createElement('span');
    name.className = 'pack-item-name';
    name.textContent = item.label;

    const wt = document.createElement('span');
    wt.className = 'pack-item-weight';
    wt.textContent = `${item.weight} kg`;

    btn.append(name, wt);
    btn.addEventListener('click', () => {
      if (selectedIds.has(item.id)) {
        selectedIds.delete(item.id);
      } else {
        selectedIds.add(item.id);
      }
      refresh();
    });
    grid.append(btn);
  }

  submitBtn.addEventListener('click', () => {
    const result = evaluatePacking(config, [...selectedIds]);
    onComplete({
      id: 'packing-result',
      label: result.label,
      effects: result.effects,
    });
  });

  refresh();
  card.append(badge, title, weightRow, grid, submitBtn);
  return card;
}
