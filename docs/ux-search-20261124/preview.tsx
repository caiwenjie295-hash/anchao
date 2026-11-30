import { createRoot } from 'react-dom/client';
import { saveState } from '../../src/core/saveManager';
import { buildCheckpoint } from '../ux-casepath-20261003/validation/fixtureCheckpoints';
import { installFixtureMemoryStorage } from '../ux-casepath-20261003/validation/fixtureStorage';

const stage = new URLSearchParams(location.search).get('stage');
const state = buildCheckpoint(stage === 'video' ? 'qiming-both' : stage === 'qiming' ? 'qiming' : 'a1-f', 'maximized');
if (stage === 'video') {
  state.game.phase = 'A2_T07';
  state.modules.act2Research.stage = 'finale';
} else if (stage !== 'qiming') {
  state.game.phase = 'E';
  delete state.game.flags.FLAG_A1_NEWS_FOUND;
  delete state.game.flags.FLAG_A1_ROUTE_INFO_FOUND;
  state.modules.mail.readIds.push('MAIL_A1_C_001');
  state.desktop.windows.browser.status = 'maximized';
  state.desktop.activeAppId = 'browser';
  if (!state.desktop.openedOnceAppIds.includes('browser')) state.desktop.openedOnceAppIds.push('browser');
}
const { storage } = installFixtureMemoryStorage(window);
saveState(state, storage);
const { default: App } = await import('../../src/App');
createRoot(document.getElementById('root')!).render(<App />);
