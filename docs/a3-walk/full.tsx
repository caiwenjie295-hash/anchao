import { createRoot } from 'react-dom/client';
import { buildCheckpoint } from '../ux-casepath-20261003/validation/fixtureCheckpoints';
import { installFixtureMemoryStorage } from '../ux-casepath-20261003/validation/fixtureStorage';
import { SAVE_KEY, saveState } from '../../src/core/saveManager';
import { isStoryTransitionReached, storyTransitions } from '../../src/data/storyTransitionData';

const { storage } = installFixtureMemoryStorage(window);
const replay = (window as Window & { walkSnapshot?: string }).walkSnapshot;
if (replay) storage.setItem(SAVE_KEY, replay);
else {
  const state = buildCheckpoint('a3-t04');
  for (const flag of Object.keys(state.game.flags)) if (flag.startsWith('FLAG_A3_')) delete state.game.flags[flag];
  state.modules.notepad.autoEntryIds = state.modules.notepad.autoEntryIds.filter(id => !id.startsWith('NOTE_A3_'));
  state.game.phase = 'A3_T00';
  state.modules.act3 = {
    stage: 'T00', currentLensId: 'LENS_A3_T00_001', visitedLensIds: ['LENS_A3_T00_001'],
    confirmedFlagIds: [], inspectedClueIds: [],
  };
  state.modules.storyTransitions.seenIds = storyTransitions.filter(t =>
    t.phase !== 'A3_T00' && isStoryTransitionReached(state, t)).map(t => t.id);
  saveState(state, storage);
}
const { default: App } = await import('../../src/App');
createRoot(document.getElementById('root')!).render(<App/>);
