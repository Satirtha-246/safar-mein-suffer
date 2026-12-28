const MAX_CHAT_LENGTH = 200;

/**
 * Format a timestamp into a short HH:MM local time string.
 * @param {number | undefined} timestamp
 * @returns {string}
 */
function formatTime(timestamp) {
  if (typeof timestamp !== 'number') {
    return '';
  }
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Render the plain-text team chat box capped at 200 characters per message.
 * All player names and messages are inserted with textContent only.
 * @param {{
 *   messages: Array<{ id: string, uid: string, text: string, sentAt?: number }>,
 *   players: Record<string, { name?: string }>,
 *   currentUid: string,
 *   initialDraft?: string,
 *   onDraftChange?: ((text: string) => void) | null,
 *   onSend: (text: string) => void | Promise<void>
 * }} params
 * @returns {HTMLElement}
 */
export function renderChatBox({
  messages,
  players,
  currentUid,
  initialDraft = '',
  onDraftChange = null,
  onSend,
}) {
  const section = document.createElement('section');
  section.className = 'chat-box';
  section.setAttribute('aria-label', 'Team chat');

  const heading = document.createElement('h3');
  heading.className = 'chat-heading';
  heading.textContent = 'Team chat';

  const list = document.createElement('ul');
  list.className = 'chat-list';

  const sorted = [...messages].sort((a, b) => (a.sentAt ?? 0) - (b.sentAt ?? 0));

  if (sorted.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'chat-empty';
    empty.textContent = 'No messages yet. Say hi to your group!';
    list.append(empty);
  } else {
    for (const msg of sorted) {
      const item = document.createElement('li');
      item.className = msg.uid === currentUid ? 'chat-msg chat-msg-self' : 'chat-msg';

      const meta = document.createElement('div');
      meta.className = 'chat-msg-meta';

      const author = document.createElement('span');
      author.className = 'chat-author';
      author.textContent = players[msg.uid]?.name ?? 'Traveler';

      const time = document.createElement('span');
      time.className = 'chat-time';
      time.textContent = formatTime(msg.sentAt);

      meta.append(author, time);

      const body = document.createElement('p');
      body.className = 'chat-text';
      body.textContent = msg.text;

      item.append(meta, body);
      list.append(item);
    }
  }

  const form = document.createElement('form');
  form.className = 'chat-form';

  const inputWrap = document.createElement('div');
  inputWrap.className = 'chat-input-wrap';

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'text-input chat-input';
  input.maxLength = MAX_CHAT_LENGTH;
  input.placeholder = 'Message your group...';
  input.setAttribute('aria-label', 'Chat message');
  input.value = initialDraft;

  const counter = document.createElement('span');
  counter.className = 'chat-counter';
  counter.textContent = `${initialDraft.length}/${MAX_CHAT_LENGTH}`;

  input.addEventListener('input', () => {
    counter.textContent = `${input.value.length}/${MAX_CHAT_LENGTH}`;
    if (onDraftChange) {
      onDraftChange(input.value);
    }
  });

  const sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.className = 'btn btn-primary chat-send-btn';
  sendBtn.textContent = 'Send';

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      return;
    }
    sendBtn.disabled = true;
    try {
      await onSend(text);
      input.value = '';
      if (onDraftChange) {
        onDraftChange('');
      }
      counter.textContent = `0/${MAX_CHAT_LENGTH}`;
    } finally {
      sendBtn.disabled = false;
    }
  });

  inputWrap.append(input, counter);
  form.append(inputWrap, sendBtn);
  section.append(heading, list, form);
  return section;
}
