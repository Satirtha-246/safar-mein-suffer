import { createNetController } from './app/netController.js';
import { createRouter, renderOverlay } from './app/router.js';
import { createCompassIcon, mountAppShell } from './app/shell.js';
import { createSoloController } from './app/soloController.js';
import { createWorldController } from './app/worldController.js';
import { appStore } from './state/store.js';
import { clearPostcards, listPostcards } from './storage/albumDb.js';
import { playSfx, renderMuteButton } from './ui/audio.js';
import { renderAlbumScreen } from './ui/screens/albumScreen.js';
import { renderHomeScreen } from './ui/screens/homeScreen.js';
import { renderV2PickerScreen } from './ui/screens/v2PickerScreen.js';

const shell = mountAppShell(document.getElementById('app'));
const router = createRouter();

let pickerHubId = 'darjeeling';
let pickerRoleId = 'leader';
let pickerDifficulty = 'normal';
let cachedPostcards = [];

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
  onEnterShared3D: (mpSession) => {
    const myRoles = Object.keys(mpSession.room?.players?.[mpSession.uid]?.roles ?? {});
    router.setMode('world3d');
    world?.start({
      hubId: 'darjeeling',
      roleId: myRoles[0] ?? 'leader',
      difficulty: mpSession.room?.settings?.budget ?? 'normal',
      mpSession,
    });
  },
  onChange: renderApp,
});

const world = shell
  ? createWorldController({
      sceneLayer: shell.sceneLayer,
      hudLayer: shell.hudLayer,
      onExit: () => {
        const hasRoom = Boolean(appStore.getState().roomCode);
        router.setMode(hasRoom ? 'multiplayer' : 'home');
      },
    })
  : null;

async function openAlbum() {
  cachedPostcards = await listPostcards();
  router.setMode('album');
}

function renderApp() {
  if (!shell) return;
  const mode = router.getMode();
  topBar.style.display = mode === 'world3d' ? 'none' : 'flex';

  if (mode === 'world3d') {
    shell.overlayLayer.replaceChildren();
    return;
  }
  if (mode === 'picker') {
    renderOverlay(shell.overlayLayer, [
      renderV2PickerScreen({
        selectedHubId: pickerHubId,
        selectedRoleId: pickerRoleId,
        difficulty: pickerDifficulty,
        onSelectHub: (id) => {
          playSfx('tap');
          pickerHubId = id;
          renderApp();
        },
        onSelectRole: (id) => {
          playSfx('tap');
          pickerRoleId = id;
          renderApp();
        },
        onSelectDifficulty: (id) => {
          playSfx('tap');
          pickerDifficulty = id;
          renderApp();
        },
        onLaunch: () => {
          playSfx('success');
          router.setMode('world3d');
          world?.start({
            hubId: pickerHubId,
            roleId: pickerRoleId,
            difficulty: pickerDifficulty,
          });
        },
        onBack: () => {
          playSfx('tap');
          router.setMode('home');
        },
      }),
    ]);
    return;
  }
  if (mode === 'album') {
    renderOverlay(shell.overlayLayer, [
      renderAlbumScreen({
        postcards: cachedPostcards,
        onClear: async () => {
          await clearPostcards();
          cachedPostcards = [];
          renderApp();
        },
        onBack: () => {
          playSfx('tap');
          router.setMode('home');
        },
      }),
    ]);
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
        playSfx('tap');
        router.setMode('picker');
      },
      onOpenAlbum: () => {
        playSfx('tap');
        openAlbum();
      },
    }),
  ]);
}

if (shell) shell.hudLayer.append(topBar);
router.subscribe(renderApp);
appStore.subscribe((state) => {
  if (router.getMode() === 'world3d' && state.roomCode) {
    world?.syncRoom(state.room);
  }
  if (router.getMode() === 'multiplayer' || router.getMode() === 'home') {
    renderApp();
  }
});
renderApp();
