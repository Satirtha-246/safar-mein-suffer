const app = document.getElementById('app');

/**
 * Render the initial placeholder screen while setup is in progress.
 * @param {HTMLElement | null} container
 */
export function renderPlaceholder(container) {
  if (!container) {
    return;
  }

  const card = document.createElement('main');
  card.className = 'placeholder-card';

  const title = document.createElement('h1');
  title.className = 'placeholder-title';
  title.textContent = 'Safar-Mein-Suffer';

  const subtitle = document.createElement('p');
  subtitle.className = 'placeholder-subtitle';
  subtitle.textContent =
    'Setup complete. The co-operative trip game with your friends is coming next.';

  card.append(title, subtitle);
  container.replaceChildren(card);
}

renderPlaceholder(app);
