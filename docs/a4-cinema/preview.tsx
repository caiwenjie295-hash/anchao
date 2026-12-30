import { createRoot } from 'react-dom/client';
import { buildCheckpoint } from '../ux-casepath-20261003/validation/fixtureCheckpoints';
import { installFixtureMemoryStorage } from '../ux-casepath-20261003/validation/fixtureStorage';
import { SAVE_KEY, saveState } from '../../src/core/saveManager';
import { isStoryTransitionReached, storyTransitions } from '../../src/data/storyTransitionData';

const { storage } = installFixtureMemoryStorage(window);
const replay = (window as Window & { cinemaSnapshot?: string }).cinemaSnapshot;
if (replay) storage.setItem(SAVE_KEY, replay);
else {
  const stage = new URLSearchParams(location.search).get('stage') ?? 'T01';
  if (!/^T(0[1-9]|10)$/.test(stage)) throw new Error('阶段应为 T01 到 T10');
  const n = Number(stage.slice(1));
  const state = buildCheckpoint('a4-blog');
  const a4 = state.modules.act4;
  a4.stage = stage as typeof a4.stage;
  state.game.phase = ('A4_' + stage) as typeof state.game.phase;
  for (const flag of Object.keys(state.game.flags)) if (flag.startsWith('FLAG_A4_')) delete state.game.flags[flag];
  a4.completedNarrativeSectionIds = Array.from({length: n - 1}, (_, i) => {
    const id = 'T' + String(i + 1).padStart(2, '0');
    state.game.flags['FLAG_A4_' + id + '_COMPLETE'] = true;
    return 'A4_READ_' + id;
  });
  if (n < 3) {
    a4.unlockedAccountIds = [];
    a4.checkedMailRecipients = [];
    a4.completedNarrativeActionIds = [];
  }
  if (n > 4) {
    a4.viewedWakeMail = true;
    a4.completedNarrativeActionIds.push('A4_T04_WAKE_MAIL_OPENED');
  }
  if (n > 8) a4.completedNarrativeActionIds.push('A4_T08_ARCHIVE_OPENED');
  if (n > 9) {
    a4.packageStep = 3;
    a4.broadcastIndex = 6;
    a4.completedNarrativeActionIds.push('A4_T09_NOTE_HIDDEN', 'A4_T09_DOOR_EXITED');
  }
  state.modules.storyTransitions.seenIds = storyTransitions.filter(t => isStoryTransitionReached(state,t)).map(t => t.id);
  saveState(state, storage);
}
const { default: App } = await import('../../src/App');
createRoot(document.getElementById('root')!).render(<App/>);
