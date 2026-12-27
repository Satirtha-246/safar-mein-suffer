import { getStartingBudget } from '../../game/meters.js';

const BUDGET_OPTIONS = [
  { id: 'tight', label: 'Tight' },
  { id: 'normal', label: 'Normal' },
  { id: 'rich', label: 'Rich' },
];

/**
 * Render the single-player Darjeeling start screen with budget selection.
 * @param {{
 *   baseBudget: number,
 *   budgetMode: 'tight' | 'normal' | 'rich',
 *   roleNames: string[],
 *   onBudgetChange: (mode: 'tight' | 'normal' | 'rich') => void,
 *   onStart: () => void
 * }} params
 * @returns {HTMLElement}
 */
export function renderStartScreen({ baseBudget, budgetMode, roleNames, onBudgetChange, onStart }) {
  const card = document.createElement('section');
  card.className = 'card start-card';

  const badge = document.createElement('span');
  badge.className = 'badge badge-slot';
  badge.textContent = 'Single-player prototype · 3 days';

  const title = document.createElement('h1');
  title.className = 'start-title';
  title.textContent = 'Safar-Mein-Suffer';

  const destination = document.createElement('p');
  destination.className = 'start-destination';
  destination.textContent = 'Darjeeling Trip';

  const summary = document.createElement('p');
  summary.className = 'start-subtitle';
  summary.textContent =
    'Play solo while holding all four roles. Survive 3 days across morning, afternoon, and evening events.';

  const rolesBox = document.createElement('div');
  rolesBox.className = 'roles-summary';

  const rolesHeading = document.createElement('span');
  rolesHeading.className = 'section-label';
  rolesHeading.textContent = 'Your roles';
  rolesBox.append(rolesHeading);

  const rolesList = document.createElement('div');
  rolesList.className = 'role-chips';
  for (const roleName of roleNames) {
    const chip = document.createElement('span');
    chip.className = 'badge badge-role';
    chip.textContent = roleName;
    rolesList.append(chip);
  }
  rolesBox.append(rolesList);

  const budgetGroup = document.createElement('div');
  budgetGroup.className = 'budget-group';

  const budgetLabel = document.createElement('span');
  budgetLabel.className = 'section-label';
  budgetLabel.textContent = 'Choose starting budget';
  budgetGroup.append(budgetLabel);

  const budgetButtons = document.createElement('div');
  budgetButtons.className = 'budget-options';

  for (const option of BUDGET_OPTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = option.id === budgetMode ? 'budget-btn budget-btn-active' : 'budget-btn';
    btn.setAttribute('aria-pressed', String(option.id === budgetMode));

    const label = document.createElement('span');
    label.className = 'budget-name';
    label.textContent = option.label;

    const amount = document.createElement('span');
    amount.className = 'budget-amount';
    amount.textContent = `₹${getStartingBudget(baseBudget, option.id).toLocaleString('en-IN')}`;

    btn.append(label, amount);
    btn.addEventListener('click', () => onBudgetChange(option.id));
    budgetButtons.append(btn);
  }

  budgetGroup.append(budgetButtons);

  const startBtn = document.createElement('button');
  startBtn.type = 'button';
  startBtn.className = 'btn btn-primary';
  startBtn.textContent = 'Start Darjeeling trip';
  startBtn.addEventListener('click', onStart);

  card.append(badge, title, destination, summary, rolesBox, budgetGroup, startBtn);
  return card;
}
