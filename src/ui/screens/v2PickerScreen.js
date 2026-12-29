import { ALL_HUBS } from '../../content/hubs/index.js';
import rolesV2 from '../../content/rolesV2.json' with { type: 'json' };

/**
 * Render the v2 Destination & Role Picker before entering a 3D/2D hub.
 * @param {{
 *   selectedHubId: string,
 *   selectedRoleId: string,
 *   difficulty: 'chill' | 'normal' | 'survival',
 *   onSelectHub: (id: string) => void,
 *   onSelectRole: (id: string) => void,
 *   onSelectDifficulty: (id: 'chill' | 'normal' | 'survival') => void,
 *   onLaunch: () => void,
 *   onBack: () => void
 * }} params
 * @returns {HTMLElement}
 */
export function renderV2PickerScreen({
  selectedHubId,
  selectedRoleId,
  difficulty,
  onSelectHub,
  onSelectRole,
  onSelectDifficulty,
  onLaunch,
  onBack,
}) {
  const card = document.createElement('section');
  card.className = 'card v2-picker-card';

  const header = document.createElement('div');
  header.className = 'discussion-top-row';
  const tw = document.createElement('div');
  const badge = document.createElement('span');
  badge.className = 'badge badge-mini';
  badge.textContent = 'v2 · All 6 Biomes · 9 Roles';
  const title = document.createElement('h1');
  title.className = 'lobby-title';
  title.textContent = 'Choose Your 3D Trip';
  tw.append(badge, title);

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'btn btn-ghost copy-btn';
  backBtn.textContent = '← Home';
  backBtn.addEventListener('click', onBack);
  header.append(tw, backBtn);

  // Destination grid (all 6!)
  const destLabel = document.createElement('span');
  destLabel.className = 'section-label';
  destLabel.textContent = '1. Pick a destination (3D + 2D fallback)';
  const destGrid = document.createElement('div');
  destGrid.className = 'destinations-grid';

  for (const hub of ALL_HUBS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = hub.id === selectedHubId ? 'dest-card dest-card-selected' : 'dest-card';
    const top = document.createElement('div');
    top.className = 'dest-top';
    const name = document.createElement('span');
    name.className = 'dest-name';
    name.textContent = hub.name;
    const tag = document.createElement('span');
    tag.className = 'badge badge-online';
    tag.textContent = hub.weather?.type ?? '3D';
    top.append(name, tag);

    const budget = document.createElement('span');
    budget.className = 'dest-budget';
    budget.textContent = `Base ₹${hub.baseBudget.toLocaleString('en-IN')} · ${hub.stations.length} stations`;
    btn.append(top, budget);
    btn.addEventListener('click', () => onSelectHub(hub.id));
    destGrid.append(btn);
  }

  // Role picker (all 9!)
  const roleLabel = document.createElement('span');
  roleLabel.className = 'section-label';
  roleLabel.textContent = '2. Starting role (you can switch live inside too)';
  const roleGrid = document.createElement('div');
  roleGrid.className = 'role-chips';

  for (const role of rolesV2) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      role.id === selectedRoleId ? 'world-role-btn world-role-active' : 'world-role-btn';
    btn.textContent = role.name;
    btn.title = role.job;
    btn.addEventListener('click', () => onSelectRole(role.id));
    roleGrid.append(btn);
  }

  // Difficulty
  const diffLabel = document.createElement('span');
  diffLabel.className = 'section-label';
  diffLabel.textContent = '3. Difficulty (deducts upfront planning cost!)';
  const diffRow = document.createElement('div');
  diffRow.className = 'budget-options';
  for (const d of [
    { id: 'chill', label: 'Chill', note: '×1.35 wallet' },
    { id: 'normal', label: 'Normal', note: '×1.00 wallet' },
    { id: 'survival', label: 'Survival', note: '×0.72 wallet' },
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = d.id === difficulty ? 'budget-btn budget-btn-active' : 'budget-btn';
    const l = document.createElement('span');
    l.className = 'budget-name';
    l.textContent = d.label;
    const n = document.createElement('span');
    n.className = 'budget-amount';
    n.textContent = d.note;
    b.append(l, n);
    b.addEventListener('click', () => onSelectDifficulty(d.id));
    diffRow.append(b);
  }

  const launchBtn = document.createElement('button');
  launchBtn.type = 'button';
  launchBtn.className = 'btn btn-accent-3d';
  launchBtn.textContent = 'Launch 3D Adventure →';
  launchBtn.addEventListener('click', onLaunch);

  card.append(header, destLabel, destGrid, roleLabel, roleGrid, diffLabel, diffRow, launchBtn);
  return card;
}
