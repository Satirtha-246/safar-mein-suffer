import { clampMeter } from '../../game/meters.js';

const METER_ITEMS = [
  { key: 'money', label: 'Money', className: 'meter-money', isCurrency: true },
  { key: 'energy', label: 'Energy', className: 'meter-energy', isCurrency: false },
  { key: 'fun', label: 'Fun', className: 'meter-fun', isCurrency: false },
  { key: 'friendship', label: 'Friendship', className: 'meter-friendship', isCurrency: false },
];

/**
 * Render the shared four-meter bar for Money, Energy, Fun, and Friendship.
 * Designed as a 2x2 grid on 360 px phones and 4 columns on wider screens.
 * @param {{ money: number, energy: number, fun: number, friendship: number }} meters
 * @param {number} startingBudget
 * @returns {HTMLElement}
 */
export function renderMetersBar(meters, startingBudget) {
  const bar = document.createElement('section');
  bar.className = 'meters-bar';
  bar.setAttribute('aria-label', 'Trip meters');

  for (const item of METER_ITEMS) {
    const value = meters[item.key] ?? 0;
    const max = item.isCurrency ? Math.max(startingBudget, 1) : 100;
    const percent = Math.round(clampMeter((value / max) * 100, 0, 100));

    const tile = document.createElement('div');
    tile.className = `meter-tile ${item.className}`;

    const header = document.createElement('div');
    header.className = 'meter-header';

    const name = document.createElement('span');
    name.className = 'meter-label';
    name.textContent = item.label;

    const reading = document.createElement('span');
    reading.className = 'meter-value';
    reading.textContent = item.isCurrency ? `₹${value.toLocaleString('en-IN')}` : `${value}/100`;

    header.append(name, reading);

    const track = document.createElement('div');
    track.className = 'meter-track';
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', item.label);
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', String(max));
    track.setAttribute('aria-valuenow', String(value));

    const fill = document.createElement('div');
    fill.className = 'meter-fill';
    fill.style.width = `${percent}%`;
    if (percent <= 20) {
      fill.classList.add('meter-fill-low');
    }

    track.append(fill);
    tile.append(header, track);
    bar.append(tile);
  }

  return bar;
}
