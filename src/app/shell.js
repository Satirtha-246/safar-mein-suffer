/**
 * Create the persistent 3-layer app shell inside #app:
 * - #scene-layer: holds Three.js WebGL canvas OR 2D fallback canvas (never torn down on UI updates)
 * - #hud-layer:   compact top bar and in-game HUD pills
 * - #overlay-layer: active screen cards (Home, Lobby, Discussion, Report, etc.)
 * @param {HTMLElement | null} root
 * @returns {{ sceneLayer: HTMLDivElement, hudLayer: HTMLDivElement, overlayLayer: HTMLDivElement } | null}
 */
export function mountAppShell(root) {
  if (!root) {
    return null;
  }

  const sceneLayer = document.createElement('div');
  sceneLayer.id = 'scene-layer';
  sceneLayer.className = 'scene-layer';

  const hudLayer = document.createElement('div');
  hudLayer.id = 'hud-layer';
  hudLayer.className = 'hud-layer';

  const overlayLayer = document.createElement('main');
  overlayLayer.id = 'overlay-layer';
  overlayLayer.className = 'game-layout overlay-layer';

  root.replaceChildren(sceneLayer, hudLayer, overlayLayer);
  return { sceneLayer, hudLayer, overlayLayer };
}

/**
 * Create a tiny inline compass SVG icon without innerHTML.
 * @returns {SVGSVGElement}
 */
export function createCompassIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('brand-icon');

  const circle = document.createElementNS(ns, 'circle');
  circle.setAttribute('cx', '12');
  circle.setAttribute('cy', '12');
  circle.setAttribute('r', '9');
  circle.setAttribute('fill', 'none');
  circle.setAttribute('stroke', 'currentColor');
  circle.setAttribute('stroke-width', '2');

  const needle = document.createElementNS(ns, 'polygon');
  needle.setAttribute('points', '10,10 16,8 14,14 8,16');
  needle.setAttribute('fill', 'currentColor');

  svg.append(circle, needle);
  return svg;
}
