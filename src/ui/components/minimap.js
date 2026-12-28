/**
 * Compact 108x108 live corner minimap showing roads, all 10 role stations,
 * and the player's position + heading across the big 3D world.
 * @param {Record<string, any>} hub
 * @returns {{ el: HTMLCanvasElement, update: (player: { x: number, z: number, yaw: number }) => void }}
 */
export function createMinimap(hub) {
  const size = 108;
  const el = document.createElement('canvas');
  el.className = 'world-minimap';
  el.width = size;
  el.height = size;
  el.setAttribute('aria-label', 'World minimap');

  const ctx = el.getContext('2d');
  const half = Math.max(hub.halfExtent ?? 36, 40);

  function toMap(val) {
    return size / 2 + (val / half) * (size * 0.42);
  }

  function update(player) {
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);

    // Background disc
    ctx.fillStyle = 'rgba(20, 32, 42, 0.78)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // Cross road lines
    ctx.strokeStyle = 'rgba(220, 226, 232, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(size / 2, 8);
    ctx.lineTo(size / 2, size - 8);
    ctx.moveTo(8, toMap(-4));
    ctx.lineTo(size - 8, toMap(-4));
    ctx.stroke();

    // Colored station dots
    for (const st of hub.stations ?? []) {
      ctx.fillStyle = st.color ?? '#eab308';
      ctx.beginPath();
      ctx.arc(toMap(st.x), toMap(st.z), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player heading arrow
    const px = toMap(player.x);
    const pz = toMap(player.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-player.yaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4.5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  return { el, update };
}
