/**
 * Touch- and mouse-friendly left-thumb virtual joystick for phone controls.
 * @param {(vec: { dx: number, dz: number }) => void} onMove
 * @returns {HTMLElement}
 */
export function renderVirtualJoystick(onMove) {
  const base = document.createElement('div');
  base.className = 'joystick-base';
  base.setAttribute('aria-label', 'Movement joystick');

  const knob = document.createElement('div');
  knob.className = 'joystick-knob';
  base.append(knob);

  const maxRadius = 34;
  let activePointerId = null;

  function reset() {
    activePointerId = null;
    knob.style.transform = 'translate(0px, 0px)';
    onMove({ dx: 0, dz: 0 });
  }

  function updateFromPointer(event) {
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    onMove({ dx: dx / maxRadius, dz: dy / maxRadius });
  }

  base.addEventListener('pointerdown', (event) => {
    activePointerId = event.pointerId;
    base.setPointerCapture?.(event.pointerId);
    updateFromPointer(event);
  });

  base.addEventListener('pointermove', (event) => {
    if (event.pointerId !== activePointerId) {
      return;
    }
    updateFromPointer(event);
  });

  base.addEventListener('pointerup', (event) => {
    if (event.pointerId === activePointerId) {
      reset();
    }
  });

  base.addEventListener('pointercancel', (event) => {
    if (event.pointerId === activePointerId) {
      reset();
    }
  });

  return base;
}
