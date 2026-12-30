import { createRoot } from 'react-dom/client';
import { buildCheckpoint } from '../ux-casepath-20261003/validation/fixtureCheckpoints';
import { installFixtureMemoryStorage } from '../ux-casepath-20261003/validation/fixtureStorage';
import { SAVE_KEY, saveState } from '../../src/core/saveManager';
import { ACT3_STAGE_COMPLETION_FLAG, ACT3_STAGE_GATE_FLAG, act3RequiredClueIds } from '../../src/data/act3Data';
import { isStoryTransitionReached, storyTransitions } from '../../src/data/storyTransitionData';

const storage = installFixtureMemoryStorage(window).storage;
const state = buildCheckpoint('a3-t04');
const stage = location.search.includes('return') ? 'T07' : 'T02';
const prior = (['T00','T01','T02','T03','T04','T05','T06'] as const).filter(s => s < stage);
for (const key of Object.keys(state.game.flags)) if (key.startsWith('FLAG_A3_')) delete state.game.flags[key];
state.game.phase = stage === 'T02' ? 'A3_T02' : 'A3_T07';
state.modules.act3 = {
  stage,
  currentLensId: 'LENS_A3_' + stage + '_001',
  visitedLensIds: [...prior, stage].map(s => 'LENS_A3_' + s + '_001'),
  inspectedClueIds: prior.flatMap(act3RequiredClueIds),
  confirmedFlagIds: prior.map(s => ACT3_STAGE_COMPLETION_FLAG[s]),
};
for (const s of prior) {
  state.game.flags[ACT3_STAGE_COMPLETION_FLAG[s]] = true;
  state.game.flags[ACT3_STAGE_GATE_FLAG[s]] = true;
}
state.modules.storyTransitions.seenIds = storyTransitions.filter(t => isStoryTransitionReached(state,t)).map(t => t.id);
// The browser test can carry an in-memory snapshot across one hard reload.
const replay = (window as Window & { walkSnapshot?: string }).walkSnapshot;
if (replay) storage.setItem(SAVE_KEY, replay);
else saveState(state, storage);
const { default: App } = await import('../../src/App');
createRoot(document.getElementById('root')!).render(<App />);
