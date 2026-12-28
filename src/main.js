import { createNetController } from './app/netController.js';
import { createRouter, renderOverlay } from './app/router.js';
import { createCompassIcon, mountAppShell } from './app/shell.js';
import { createSoloController } from './app/soloController.js';
import { createWorldController } from './app/worldController.js';
import { appStore } from './state/store.js';
import { playSfx, renderMuteButton } from './ui/audio.js';
import { renderHomeScreen } from './ui/screens/homeScreen.js';

const shell = mountAppShell(document.getElementById('app'));
const router = createRouter();

const topBar = (() => {
  const bar = document.createElement('header');
  bar.className = 'top-utility-bar';
  const brand = document.createElement('span');
  brand.className = 'brand-label';
  const label = document.createElement('span');
  label.textContent = 'Safar-Mein-Suffer';
  brand.append(createCompassIcon(), label);
  bar.append(brand, renderMuteButton());
  return bar;
})();

const solo = createSoloController({
  onChange: renderApp,
  onBackHome: () => router.setMode('home'),
});

const net = createNetController({
  onEnterRoom: () => router.setMode('multiplayer'),
  onLeaveRoom: () => router.setMode('home'),
  onChange: renderApp,
});

const world = shell
  ? createWorldController({
      sceneLayer: shell.sceneLayer,
      hudLayer: shell.hudLayer,
      onExit: () => router.setMode('home'),
    })
  : null;

function renderApp() {
  if (!shell) return;
  const mode = router.getMode();
  topBar.style.display = mode === 'world3d' ? 'none' : 'flex';

  if (mode === 'world3d') {
    shell.overlayLayer.replaceChildren();
    return;
  }
  if (mode === 'solo') {
    renderOverlay(shell.overlayLayer, solo.renderNodes());
    return;
  }
  if (mode === 'multiplayer') {
    renderOverlay(shell.overlayLayer, net.renderNodes());
    return;
  }

  renderOverlay(shell.overlayLayer, [
    renderHomeScreen({
      ...net.getHomeProps(),
      onPlaySolo: () => {
        playSfx('tap');
        router.setMode('solo');
      },
      onExplore3D: () => {
        playSfx('success');
        router.setMode('world3d');
        world?.start();
      },
    }),
  ]);
}

if (shell) shell.hudLayer.append(topBar);
router.subscribe(renderApp);
appStore.subscribe(() => {
  if (router.getMode() === 'multiplayer' || router.getMode() === 'home') {
    renderApp();
  }
});
renderApp();
