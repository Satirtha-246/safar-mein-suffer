import { createNetController } from './app/netController.js';
import { createRouter, renderOverlay } from './app/router.js';
import { createCompassIcon, mountAppShell } from './app/shell.js';
import { createSoloController } from './app/soloController.js';
import { appStore } from './state/store.js';
import { playSfx, renderMuteButton } from './ui/audio.js';
import { renderHomeScreen } from './ui/screens/homeScreen.js';

const shell = mountAppShell(document.getElementById('app'));
const router = createRouter();

function renderTopBar() {
  const bar = document.createElement('header');
  bar.className = 'top-utility-bar';

  const brand = document.createElement('span');
  brand.className = 'brand-label';
  const label = document.createElement('span');
  label.textContent = 'Safar-Mein-Suffer';
  brand.append(createCompassIcon(), label);

  bar.append(brand, renderMuteButton());
  return bar;
}

const solo = createSoloController({
  onChange: renderApp,
  onBackHome: () => router.setMode('home'),
});

const net = createNetController({
  onEnterRoom: () => router.setMode('multiplayer'),
  onLeaveRoom: () => router.setMode('home'),
  onChange: renderApp,
});

function renderApp() {
  if (!shell) {
    return;
  }

  const mode = router.getMode();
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
    }),
  ]);
}

if (shell) {
  shell.hudLayer.append(renderTopBar());
}

router.subscribe(renderApp);
appStore.subscribe(() => {
  if (router.getMode() === 'multiplayer' || router.getMode() === 'home') {
    renderApp();
  }
});

renderApp();
