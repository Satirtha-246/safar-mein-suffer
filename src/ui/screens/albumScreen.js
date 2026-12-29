/**
 * Render the local Trip Album screen displaying saved 3D Photographer postcards.
 * @param {{
 *   postcards: Array<{ id: string, destination: string, role: string, caption: string, imageUrl: string, createdAt: number }>,
 *   onClear: () => void | Promise<void>,
 *   onBack: () => void
 * }} params
 * @returns {HTMLElement}
 */
export function renderAlbumScreen({ postcards, onClear, onBack }) {
  const card = document.createElement('section');
  card.className = 'card album-card';

  const header = document.createElement('div');
  header.className = 'discussion-top-row';
  const titleWrap = document.createElement('div');
  const badge = document.createElement('span');
  badge.className = 'badge badge-slot';
  badge.textContent = 'Saved on this device';
  const title = document.createElement('h1');
  title.className = 'lobby-title';
  title.textContent = 'Trip Album';
  titleWrap.append(badge, title);

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'btn btn-ghost copy-btn';
  backBtn.textContent = '← Home';
  backBtn.addEventListener('click', onBack);
  header.append(titleWrap, backBtn);

  card.append(header);

  if (postcards.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'start-subtitle';
    empty.textContent =
      'No postcards yet! Walk to a Photo Point in 3D mode to snap and save your first memory.';
    card.append(empty);
    return card;
  }

  const grid = document.createElement('div');
  grid.className = 'album-grid';

  for (const pc of postcards) {
    const fig = document.createElement('figure');
    fig.className = 'postcard-tile';

    const img = document.createElement('img');
    img.src = pc.imageUrl;
    img.alt = pc.caption;
    img.className = 'postcard-img';
    img.loading = 'lazy';

    const cap = document.createElement('figcaption');
    cap.className = 'postcard-caption';
    cap.textContent = `${pc.destination} · ${pc.caption}`;

    fig.append(img, cap);
    grid.append(fig);
  }

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'btn btn-ghost';
  clearBtn.textContent = 'Clear album';
  clearBtn.addEventListener('click', onClear);

  card.append(grid, clearBtn);
  return card;
}
