/**
 * Compact 116x116 live corner minimap supporting BOTH the 1,200x1,200 m open-world
 * winding loop road (+ North/South zone gates) AND the smaller 2D hub fallback!
 * @param {{ halfExtent?: number, stations?: Array<{ x: number, z: number, color?: string, role?: string }> }} hub
 */
export function createMinimap(hub) {
  const size = 116;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.className = 'world-minimap';
  canvas.setAttribute('aria-label', 'World radar minimap');
  const ctx = canvas.getContext('2d');

  let half = Math.max(hub.halfExtent ?? 40, 40);
  let stations = hub.stations ?? [];
  let roadPts = [];
  let connectorPts = [];

  function toPx(x, z) {
    const pad = 8;
    const span = size - pad * 2;
    return [pad + ((x + half) / (half * 2)) * span, pad + ((z + half) / (half * 2)) * span];
  }

  function setZoneData(next) {
    half = Math.max(next.halfExtent ?? half, 40);
    stations = next.stations ?? [];
    roadPts = next.roadPts ?? [];
    connectorPts = next.connectorPts ?? [];
  }

  function update(player) {
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(15, 23, 34, 0.8)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // Draw open-world loop road & N/S connector highway when available
    if (roadPts.length > 1) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      roadPts.forEach((p, idx) => {
        const [px, py] = toPx(p.x, p.z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();

      if (connectorPts.length > 1) {
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        connectorPts.forEach((p, idx) => {
          const [px, py] = toPx(p.x, p.z);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(size / 2, 10);
      ctx.lineTo(size / 2, size - 10);
      ctx.moveTo(10, size / 2);
      ctx.lineTo(size - 10, size / 2);
      ctx.stroke();
    }

    // Station & transition gate dots
    for (const st of stations) {
      const [sx, sy] = toPx(st.x, st.z);
      const isGate = st.role === 'travel';
      ctx.fillStyle = st.color ?? '#22c55e';
      ctx.beginPath();
      ctx.arc(sx, sy, isGate ? 4.2 : 2.8, 0, Math.PI * 2);
      ctx.fill();
      if (isGate) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Player heading arrow
    const [px, py] = toPx(player.x ?? 0, player.z ?? 0);
    const yaw = player.yaw ?? 0;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(yaw);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-4.5, -4);
    ctx.lineTo(4.5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  return { el: canvas, setZoneData, update };
}
