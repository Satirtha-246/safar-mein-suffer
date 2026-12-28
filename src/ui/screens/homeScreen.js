/**
 * Render the Home screen with Create room, Join room, and Play solo actions.
 * @param {{
 *   playerName?: string,
 *   joinCode?: string,
 *   error?: string | null,
 *   busy?: boolean,
 *   onCreateRoom: (name: string) => void | Promise<void>,
 *   onJoinRoom: (code: string, name: string) => void | Promise<void>,
 *   onPlaySolo: () => void,
 *   onExplore3D?: () => void,
 *   onOpenAlbum?: () => void
 * }} params
 * @returns {HTMLElement}
 */
export function renderHomeScreen({
  playerName = '',
  joinCode = '',
  error = null,
  busy = false,
  onCreateRoom,
  onJoinRoom,
  onPlaySolo,
  onExplore3D,
  onOpenAlbum,
}) {
  const card = document.createElement('section');
  card.className = 'card home-card';

  const badge = document.createElement('span');
  badge.className = 'badge badge-slot';
  badge.textContent = 'Co-op trip game · 2–4 players';

  const title = document.createElement('h1');
  title.className = 'start-title';
  title.textContent = 'Safar-Mein-Suffer';

  const subtitle = document.createElement('p');
  subtitle.className = 'start-subtitle';
  subtitle.textContent = 'Join friends with a room code, pick your trip and survive it together.';

  const nameGroup = document.createElement('div');
  nameGroup.className = 'field-group';
  const nameLabel = document.createElement('label');
  nameLabel.className = 'section-label';
  nameLabel.htmlFor = 'player-name-input';
  nameLabel.textContent = 'Your name';

  const nameInput = document.createElement('input');
  nameInput.id = 'player-name-input';
  nameInput.type = 'text';
  nameInput.className = 'text-input';
  nameInput.maxLength = 24;
  nameInput.placeholder = 'Enter your nickname';
  nameInput.value = playerName;

  nameGroup.append(nameLabel, nameInput);

  if (error) {
    const errorBox = document.createElement('p');
    errorBox.className = 'error-banner';
    errorBox.setAttribute('role', 'alert');
    errorBox.textContent = error;
    card.append(badge, title, subtitle, errorBox, nameGroup);
  } else {
    card.append(badge, title, subtitle, nameGroup);
  }

  const createBtn = document.createElement('button');
  createBtn.type = 'button';
  createBtn.className = 'btn btn-primary';
  createBtn.disabled = busy;
  createBtn.textContent = busy ? 'Connecting...' : 'Create room';
  createBtn.addEventListener('click', () => onCreateRoom(nameInput.value));

  const divider = document.createElement('div');
  divider.className = 'divider-label';
  divider.textContent = 'or join with a code';

  const joinForm = document.createElement('form');
  joinForm.className = 'join-row';

  const codeInput = document.createElement('input');
  codeInput.type = 'text';
  codeInput.className = 'text-input code-input';
  codeInput.maxLength = 6;
  codeInput.placeholder = 'ABC234';
  codeInput.setAttribute('aria-label', '6-character room code');
  codeInput.value = joinCode;

  const joinBtn = document.createElement('button');
  joinBtn.type = 'submit';
  joinBtn.className = 'btn btn-secondary join-btn';
  joinBtn.disabled = busy;
  joinBtn.textContent = 'Join room';

  joinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    onJoinRoom(codeInput.value, nameInput.value);
  });

  joinForm.append(codeInput, joinBtn);

  const soloBtn = document.createElement('button');
  soloBtn.type = 'button';
  soloBtn.className = 'btn btn-ghost';
  soloBtn.textContent = 'Play solo (v1 cards)';
  soloBtn.addEventListener('click', onPlaySolo);

  card.append(createBtn, divider, joinForm);

  if (onExplore3D) {
    const exploreBtn = document.createElement('button');
    exploreBtn.type = 'button';
    exploreBtn.className = 'btn btn-accent-3d';
    exploreBtn.textContent = 'Play 3D Adventure (6 Biomes · 9 Roles)';
    exploreBtn.addEventListener('click', onExplore3D);
    card.append(exploreBtn);
  }

  if (onOpenAlbum) {
    const albumBtn = document.createElement('button');
    albumBtn.type = 'button';
    albumBtn.className = 'btn btn-secondary';
    albumBtn.textContent = 'Trip Album (Postcards)';
    albumBtn.addEventListener('click', onOpenAlbum);
    card.append(albumBtn);
  }

  card.append(soloBtn);
  return card;
}
