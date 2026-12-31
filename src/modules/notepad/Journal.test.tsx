import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { InvestigationProgressProvider } from '../../components/InvestigationProgressContext';
import { createDefaultState } from '../../core/defaultState';
import { EventBus } from '../../core/eventBus';
import { StateManager } from '../../core/stateManager';
import { XIAOA_MAIL_ID } from '../../data/mailData';
import { NotepadApp } from './NotepadApp';

function journal(state = createDefaultState()) {
  const manager = new StateManager(new EventBus(), state);
  return renderToStaticMarkup(<InvestigationProgressProvider state={state} onContinueInvestigation={() => {}}>
    <NotepadApp manager={manager} />
  </InvestigationProgressProvider>);
}

it('keeps an unopened message out of the whole journal, including accessible labels', () => {
  const state = createDefaultState();
  expect(journal(state)).toContain('还没记下什么');
  state.game.flags.FLAG_A1_MOM_MSG_TRIGGERED = true;
  expect(journal(state)).not.toMatch(/母亲|失踪|小\s*A|下一步|继续调查/);
  state.game.flags.FLAG_A1_MOM_MSG_READ = true;
  state.game.flags.FLAG_A1_XIAOA_MISSING_KNOWN = true;
  expect(journal(state)).toContain('微信 · 母亲');
});

it('keeps notes and independently read sources available before the conversation', () => {
  const state = createDefaultState();
  state.modules.notepad.userText = '毕业照';
  state.modules.mail.readIds = [XIAOA_MAIL_ID];
  const html = journal(state);
  expect(html).toContain('毕业照');
  expect(html).toContain('邮箱原文');
  expect(html).not.toMatch(/微信 · 母亲|双S|准备出发/);
});

it('keeps the original hub for later acts', () => {
  const state = createDefaultState();
  state.game.act = 2;
  expect(journal(state)).toContain('当前调查');
});

it('shows the unlocked departure and saved question without later discoveries', () => {
  const state = createDefaultState();
  state.game.phase = 'F';
  state.modules.notepad.autoEntryIds = ['NOTE_A1_E_001'];
  const html = journal(state);
  expect(html).toContain('准备出发');
  expect(html).toContain('七公里的路线');
  expect(html).not.toContain('双S');
});
