import { createRoot } from 'react-dom/client';
import { installFixtureMemoryStorage } from '../ux-casepath-20261003/validation/fixtureStorage';
import { saveState } from '../../src/core/saveManager';
import { buildCheckpoint } from '../ux-casepath-20261003/validation/fixtureCheckpoints';

// Disposable browser preview only: this checkpoint stays in isolated memory
// storage and is never read from or written to the player's saved game.
const storage = installFixtureMemoryStorage(window).storage;
const act1Preview = new URLSearchParams(location.search).get('act') === '1';
const state = buildCheckpoint(act1Preview ? 'a1-f' : 'a3-t04');
if (act1Preview) {
  state.game.phase = 'H';
  state.modules.scene.journeyStarted = true;
  state.modules.scene.currentSceneId = 'SCENE_A1_H_001';
  state.game.flags.FLAG_A1_AW_PHOTO_TAKEN = true;
} else {
  state.game.act = 3;
  state.game.phase = 'A3_T00';
  state.modules.act3.stage = 'T00';
  state.modules.act3.currentLensId = 'LENS_A3_T00_004';
  state.modules.act3.visitedLensIds = ['LENS_A3_T00_001', 'LENS_A3_T00_002', 'LENS_A3_T00_003', 'LENS_A3_T00_004'];
  state.modules.act3.inspectedClueIds = [];
  state.modules.act3.confirmedFlagIds = [];
  state.game.flags = Object.fromEntries(Object.entries(state.game.flags).filter(([id]) => !id.startsWith('FLAG_A3_')));
}
saveState(state, storage);

const params = new URLSearchParams(location.search);
if (params.get('motion') === 'reduce') {
  const nativeMatchMedia = window.matchMedia.bind(window);
  window.matchMedia = (query: string) => query.includes('prefers-reduced-motion')
    ? { matches: true, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true }
    : nativeMatchMedia(query);
}

const { default: App } = await import('../../src/App');
createRoot(document.getElementById('root')!).render(<App />);
document.documentElement.dataset.redesignPreview = act1Preview ? 'a1-mountain-entry' : 'a3-mountain-entry';
if (act1Preview) {
  const enterScene = window.setInterval(() => {
    const action = [...document.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === '查看石壁');
    if (!action) return;
    window.clearInterval(enterScene);
    action.click();
  }, 100);
  window.setTimeout(() => window.clearInterval(enterScene), 10_000);
}
