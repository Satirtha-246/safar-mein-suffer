import { getStartingBudget } from '../../game/meters.js';
import { renderChatBox } from '../components/chatBox.js';

/**
 * Format remaining milliseconds as M:SS.
 * @param {number} remainingMs
 * @returns {string}
 */
function formatCountdown(remainingMs) {
  const safeSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Convert a Firebase chat map into an array with message IDs.
 * @param {Record<string, any> | undefined} chatMap
 * @returns {Array<{ id: string, uid: string, text: string, sentAt?: number }>}
 */
function toChatArray(chatMap = {}) {
  return Object.entries(chatMap).map(([id, entry]) => ({
    id,
    uid: entry.uid,
    text: entry.text,
    sentAt: entry.sentAt,
  }));
}

/**
 * Render the Discussion zone screen: 6 trip cards, countdown timer,
 * role picking, Ready button, and embedded 200-char team chat.
 * @param {{
 *   room: Record<string, any>,
 *   currentUid: string,
 *   isHost: boolean,
 *   destinations: Array<{
 *     id: string,
 *     name: string,
 *     budget: number,
 *     playable: boolean,
 *     tagline: string,
 *     highlights: string[]
 *   }>,
 *   roles: Array<{ id: string, name: string, responsibility: string }>,
 *   now?: number,
 *   onVoteDestination: (destinationId: string) => void | Promise<void>,
 *   onPickRole: (roleId: string) => void | Promise<void>,
 *   onToggleReady: (ready: boolean) => void | Promise<void>,
 *   onSendChat: (text: string) => void | Promise<void>,
 *   chatDraft?: string,
 *   onChatDraftChange?: ((text: string) => void) | null,
 *   onLockAndReveal: () => void | Promise<void>
 * }} params
 * @returns {HTMLElement}
 */
export function renderDiscussionScreen({
  room,
  currentUid,
  isHost,
  destinations,
  roles,
  now = Date.now(),
  onVoteDestination,
  onPickRole,
  onToggleReady,
  onSendChat,
  chatDraft = '',
  onChatDraftChange = null,
  onLockAndReveal,
}) {
  const settings = room?.settings ?? {};
  const players = room?.players ?? {};
  const playerEntries = Object.entries(players);
  const me = players[currentUid] ?? {};
  const destinationVotes = room?.votes?.destination ?? {};
  const myVote = destinationVotes[currentUid] ?? null;
  const rolePicks = room?.rolePicks ?? {};
  const myRolePick = rolePicks[currentUid] ?? null;
  const deadline = room?.state?.deadline ?? null;
  const readyCount = playerEntries.filter(([, p]) => Boolean(p.ready)).length;

  const wrapper = document.createElement('div');
  wrapper.className = 'discussion-layout';

  // Top summary + timer
  const headerCard = document.createElement('section');
  headerCard.className = 'card discussion-header';

  const topRow = document.createElement('div');
  topRow.className = 'discussion-top-row';

  const titleWrap = document.createElement('div');
  const badge = document.createElement('span');
  badge.className = 'badge badge-slot';
  badge.textContent = 'Discussion zone';
  const title = document.createElement('h1');
  title.className = 'discussion-title';
  title.textContent = 'Vote on your trip';
  titleWrap.append(badge, title);

  const timerBadge = document.createElement('span');
  timerBadge.className = 'timer-badge';
  timerBadge.textContent = deadline ? formatCountdown(deadline - now) : '--:--';
  timerBadge.dataset.deadline = deadline ? String(deadline) : '';

  topRow.append(titleWrap, timerBadge);

  const readyRow = document.createElement('div');
  readyRow.className = 'ready-row';

  const readyBtn = document.createElement('button');
  readyBtn.type = 'button';
  readyBtn.className = me.ready ? 'btn btn-secondary' : 'btn btn-primary';
  readyBtn.textContent = me.ready
    ? `Ready ✓ (${readyCount}/${playerEntries.length})`
    : `Tap when ready (${readyCount}/${playerEntries.length})`;
  readyBtn.addEventListener('click', () => onToggleReady(!me.ready));

  readyRow.append(readyBtn);

  if (isHost) {
    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    lockBtn.className = 'btn btn-secondary';
    lockBtn.textContent = 'Reveal trip & roles';
    lockBtn.addEventListener('click', onLockAndReveal);
    readyRow.append(lockBtn);
  }

  headerCard.append(topRow, readyRow);

  // Destination cards
  const cardsSection = document.createElement('section');
  cardsSection.className = 'card';

  const cardsHeading = document.createElement('h2');
  cardsHeading.className = 'section-label';
  cardsHeading.textContent =
    settings.destinationMode === 'host'
      ? 'Pick destination (host decides)'
      : 'Trip cards (tap a playable destination)';

  const cardsGrid = document.createElement('div');
  cardsGrid.className = 'destinations-grid';

  for (const dest of destinations) {
    const votesForDest = Object.values(destinationVotes).filter((v) => v === dest.id).length;
    const isSelected = myVote === dest.id;
    const canVote =
      dest.playable &&
      (settings.destinationMode !== 'host' || isHost) &&
      settings.destinationMode !== 'random';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dest-card';
    if (!dest.playable) {
      btn.classList.add('dest-card-locked');
    } else if (isSelected) {
      btn.classList.add('dest-card-selected');
    }
    btn.disabled = !canVote;

    const top = document.createElement('div');
    top.className = 'dest-top';

    const name = document.createElement('span');
    name.className = 'dest-name';
    name.textContent = dest.name;

    const status = document.createElement('span');
    status.className = dest.playable ? 'badge badge-online' : 'badge badge-offline';
    status.textContent = dest.playable
      ? votesForDest > 0
        ? `${votesForDest} vote${votesForDest === 1 ? '' : 's'}`
        : 'Playable'
      : 'Coming soon';

    top.append(name, status);

    const budget = document.createElement('span');
    budget.className = 'dest-budget';
    const roomBudget = getStartingBudget(dest.budget, settings.budget ?? 'normal');
    budget.textContent = `Team budget: ₹${roomBudget.toLocaleString('en-IN')}`;

    const tagline = document.createElement('span');
    tagline.className = 'dest-tagline';
    tagline.textContent = dest.tagline;

    const highlights = document.createElement('span');
    highlights.className = 'dest-highlights';
    highlights.textContent = dest.highlights.join(' · ');

    btn.append(top, budget, tagline, highlights);
    if (canVote) {
      btn.addEventListener('click', () => onVoteDestination(dest.id));
    }
    cardsGrid.append(btn);
  }

  cardsSection.append(cardsHeading, cardsGrid);

  // Role picking / reveal card
  const rolesCard = document.createElement('section');
  rolesCard.className = 'card';

  const rolesHeading = document.createElement('h2');
  rolesHeading.className = 'section-label';
  rolesHeading.textContent =
    settings.roleMode === 'choose'
      ? 'Pick your preferred role (ties drawn randomly)'
      : 'Roles (revealed when discussion ends)';

  const rolesGrid = document.createElement('div');
  rolesGrid.className = 'role-pick-grid';

  for (const role of roles) {
    const isChosen = myRolePick === role.id;
    const claimants = Object.entries(rolePicks)
      .filter(([, picked]) => picked === role.id)
      .map(([uid]) => players[uid]?.name ?? 'Player');

    const roleBtn = document.createElement('button');
    roleBtn.type = 'button';
    roleBtn.className = isChosen ? 'role-pick-btn role-pick-active' : 'role-pick-btn';
    roleBtn.disabled = settings.roleMode !== 'choose';

    const rName = document.createElement('span');
    rName.className = 'role-pick-name';
    rName.textContent = role.name;

    const rDesc = document.createElement('span');
    rDesc.className = 'role-pick-desc';
    rDesc.textContent = role.responsibility;

    roleBtn.append(rName, rDesc);

    if (claimants.length > 0) {
      const pickedBy = document.createElement('span');
      pickedBy.className = 'role-pick-claimants';
      pickedBy.textContent = `Picked by: ${claimants.join(', ')}`;
      roleBtn.append(pickedBy);
    }

    if (settings.roleMode === 'choose') {
      roleBtn.addEventListener('click', () => onPickRole(role.id));
    }
    rolesGrid.append(roleBtn);
  }

  rolesCard.append(rolesHeading, rolesGrid);

  // Role reveal summary if already assigned
  const assignedRoles = Object.keys(me.roles ?? {});
  if (assignedRoles.length > 0) {
    const revealBox = document.createElement('div');
    revealBox.className = 'reveal-box';
    const revealNames = assignedRoles.map((id) => roles.find((role) => role.id === id)?.name ?? id);
    revealBox.textContent = `Your assigned role(s): ${revealNames.join(', ')}`;
    rolesCard.append(revealBox);
  }

  // Embedded plain-text chat
  const chatCard = document.createElement('section');
  chatCard.className = 'card';
  chatCard.append(
    renderChatBox({
      messages: toChatArray(room?.chat),
      players,
      currentUid,
      initialDraft: chatDraft,
      onDraftChange: onChatDraftChange,
      onSend: onSendChat,
    })
  );

  wrapper.append(headerCard, cardsSection, rolesCard, chatCard);
  return wrapper;
}

/**
 * Render the brief reveal card shown right after discussion locks the trip and roles.
 * @param {{
 *   destinationName: string,
 *   startingBudget: number,
 *   players: Record<string, { name?: string, roles?: Record<string, boolean> }>,
 *   roles: Array<{ id: string, name: string }>,
 *   isHost: boolean,
 *   onContinue: () => void | Promise<void>
 * }} params
 * @returns {HTMLElement}
 */
export function renderRoleRevealCard({
  destinationName,
  startingBudget,
  players,
  roles,
  isHost,
  onContinue,
}) {
  const card = document.createElement('section');
  card.className = 'card reveal-card';

  const badge = document.createElement('span');
  badge.className = 'badge badge-slot';
  badge.textContent = 'Trip revealed';

  const title = document.createElement('h1');
  title.className = 'report-title';
  title.textContent = `${destinationName} · ₹${startingBudget.toLocaleString('en-IN')}`;

  const list = document.createElement('ul');
  list.className = 'players-list';

  for (const player of Object.values(players)) {
    const item = document.createElement('li');
    item.className = 'player-row';

    const name = document.createElement('span');
    name.className = 'player-name';
    name.textContent = player.name ?? 'Traveler';

    const roleIds = Object.keys(player.roles ?? {});
    const roleText = document.createElement('span');
    roleText.className = 'badge badge-role';
    roleText.textContent = roleIds
      .map((id) => roles.find((r) => r.id === id)?.name ?? id)
      .join(', ');

    item.append(name, roleText);
    list.append(item);
  }

  card.append(badge, title, list);

  if (isHost) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary';
    btn.textContent = 'Start planning';
    btn.addEventListener('click', onContinue);
    card.append(btn);
  } else {
    const wait = document.createElement('p');
    wait.className = 'waiting-note';
    wait.textContent = 'Waiting for host to open planning...';
    card.append(wait);
  }

  return card;
}
