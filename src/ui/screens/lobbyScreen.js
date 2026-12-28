const SETTING_FIELDS = [
  {
    key: 'roleMode',
    label: 'Role mode',
    options: [
      { value: 'auto', label: 'Auto' },
      { value: 'choose', label: 'Choose' },
      { value: 'host', label: 'Host assigns' },
    ],
  },
  {
    key: 'budget',
    label: 'Budget',
    options: [
      { value: 'tight', label: 'Tight' },
      { value: 'normal', label: 'Normal' },
      { value: 'rich', label: 'Rich' },
    ],
  },
  {
    key: 'days',
    label: 'Trip length',
    isNumber: true,
    options: [
      { value: '2', label: '2 days' },
      { value: '3', label: '3 days' },
    ],
  },
  {
    key: 'timer',
    label: 'Turn timer',
    isNumber: true,
    options: [
      { value: '30', label: '30 s' },
      { value: '45', label: '45 s' },
      { value: '60', label: '60 s' },
    ],
  },
  {
    key: 'destinationMode',
    label: 'Destination',
    options: [
      { value: 'vote', label: 'Vote' },
      { value: 'host', label: 'Host picks' },
      { value: 'random', label: 'Random' },
    ],
  },
  {
    key: 'discussionTime',
    label: 'Discussion time',
    isNumber: true,
    options: [
      { value: '2', label: '2 min' },
      { value: '3', label: '3 min' },
      { value: '4', label: '4 min' },
    ],
  },
];

/**
 * Render the Lobby screen with shareable room code, players, settings, and Quick Start.
 * @param {{
 *   roomCode: string,
 *   room: Record<string, any>,
 *   currentUid: string,
 *   isHost: boolean,
 *   onUpdateSettings: (patch: Record<string, any>) => void | Promise<void>,
 *   onQuickStart: () => void | Promise<void>,
 *   onStartDiscussion: () => void | Promise<void>,
 *   onLeave: () => void
 * }} params
 * @returns {HTMLElement}
 */
export function renderLobbyScreen({
  roomCode,
  room,
  currentUid,
  isHost,
  onUpdateSettings,
  onQuickStart,
  onStartDiscussion,
  onLeave,
}) {
  const card = document.createElement('section');
  card.className = 'card lobby-card';

  const header = document.createElement('div');
  header.className = 'lobby-header';

  const titleWrap = document.createElement('div');
  const badge = document.createElement('span');
  badge.className = 'badge badge-slot';
  badge.textContent = 'Lobby';
  const title = document.createElement('h1');
  title.className = 'lobby-title';
  title.textContent = 'Share room code';
  titleWrap.append(badge, title);

  const codeRow = document.createElement('div');
  codeRow.className = 'room-code-box';

  const codeText = document.createElement('span');
  codeText.className = 'room-code-value';
  codeText.textContent = roomCode;

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn btn-secondary copy-btn';
  copyBtn.textContent = 'Copy';
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      copyBtn.textContent = 'Copied!';
    } catch {
      copyBtn.textContent = roomCode;
    }
  });

  codeRow.append(codeText, copyBtn);
  header.append(titleWrap, codeRow);

  // Players list
  const players = room?.players ?? {};
  const playerEntries = Object.entries(players);
  const hostId = room?.meta?.hostId;

  const playersSection = document.createElement('div');
  playersSection.className = 'players-section';

  const playersHeading = document.createElement('h2');
  playersHeading.className = 'section-label';
  playersHeading.textContent = `Players (${playerEntries.length}/4)`;

  const playersList = document.createElement('ul');
  playersList.className = 'players-list';

  for (const [uid, player] of playerEntries) {
    const item = document.createElement('li');
    item.className = 'player-row';

    const name = document.createElement('span');
    name.className = 'player-name';
    name.textContent = uid === currentUid ? `${player.name} (you)` : player.name;

    const tags = document.createElement('span');
    tags.className = 'player-tags';

    if (uid === hostId) {
      const hostTag = document.createElement('span');
      hostTag.className = 'badge badge-role';
      hostTag.textContent = 'Host';
      tags.append(hostTag);
    }

    const statusTag = document.createElement('span');
    statusTag.className = player.connected === false ? 'badge badge-offline' : 'badge badge-online';
    statusTag.textContent = player.connected === false ? 'Offline' : 'Online';
    tags.append(statusTag);

    item.append(name, tags);
    playersList.append(item);
  }

  playersSection.append(playersHeading, playersList);

  // Settings panel
  const settings = room?.settings ?? {};
  const settingsSection = document.createElement('div');
  settingsSection.className = 'settings-section';

  const settingsHeading = document.createElement('h2');
  settingsHeading.className = 'section-label';
  settingsHeading.textContent = isHost ? 'Room settings' : 'Room settings (host controls)';

  const settingsGrid = document.createElement('div');
  settingsGrid.className = 'settings-grid';

  for (const field of SETTING_FIELDS) {
    const row = document.createElement('label');
    row.className = 'setting-item';

    const labelText = document.createElement('span');
    labelText.className = 'setting-label';
    labelText.textContent = field.label;

    const select = document.createElement('select');
    select.className = 'select-input';
    select.disabled = !isHost;

    for (const opt of field.options) {
      const optionEl = document.createElement('option');
      optionEl.value = opt.value;
      optionEl.textContent = opt.label;
      if (String(settings[field.key]) === opt.value) {
        optionEl.selected = true;
      }
      select.append(optionEl);
    }

    select.addEventListener('change', () => {
      const rawValue = select.value;
      const nextValue = field.isNumber ? Number(rawValue) : rawValue;
      onUpdateSettings({ [field.key]: nextValue });
    });

    row.append(labelText, select);
    settingsGrid.append(row);
  }

  settingsSection.append(settingsHeading, settingsGrid);

  const actions = document.createElement('div');
  actions.className = 'lobby-actions';

  if (isHost) {
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'btn btn-primary';
    startBtn.textContent = 'Start discussion zone';
    startBtn.addEventListener('click', onStartDiscussion);

    const quickBtn = document.createElement('button');
    quickBtn.type = 'button';
    quickBtn.className = 'btn btn-secondary';
    quickBtn.textContent = 'Quick Start (defaults + auto roles)';
    quickBtn.addEventListener('click', onQuickStart);

    actions.append(startBtn, quickBtn);
  } else {
    const waiting = document.createElement('p');
    waiting.className = 'waiting-note';
    waiting.textContent = 'Waiting for the host to start the game...';
    actions.append(waiting);
  }

  const leaveBtn = document.createElement('button');
  leaveBtn.type = 'button';
  leaveBtn.className = 'btn btn-ghost';
  leaveBtn.textContent = 'Leave room';
  leaveBtn.addEventListener('click', onLeave);
  actions.append(leaveBtn);

  card.append(header, playersSection, settingsSection, actions);
  return card;
}
