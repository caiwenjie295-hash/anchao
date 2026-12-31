import { useState } from 'react';
import { useInvestigationProgress } from '../../components/InvestigationProgressContext';
import { useAppSelector } from '../../core/hooks/useAppSelector';
import type { StateManager } from '../../core/stateManager';
import type { AppState } from '../../core/types';
import { getPendingStoryTransition } from '../../data/storyTransitionData';
import { storyClock } from '../../desktopAct1/desktop';
import { SettingsPanel } from '../settings/SettingsPanel';

function resumeLabel(state: AppState) {
  if (state.modules.scene.currentSceneId) return '回到现场';
  if (state.game.phase === 'F' && !state.modules.scene.journeyStarted) return '准备出发';
  const pending = getPendingStoryTransition(state);
  if (pending && pending.presentation !== 'immediate' && state.game.flags.FLAG_A1_XIAOA_MISSING_KNOWN) return '继续调查';
}

export function Journal({ manager }: { manager: StateManager }) {
  const [page, setPage] = useState('我的笔记');
  const context = useInvestigationProgress();
  const date = useAppSelector(manager, (s) => storyClock(s).date);
  const text = useAppSelector(manager, (s) => s.modules.notepad.userText);
  const resume = useAppSelector(manager, resumeLabel);
  const knows = useAppSelector(manager, ({ game: { flags } }) =>
    flags.FLAG_A1_MOM_MSG_READ && flags.FLAG_A1_XIAOA_MISSING_KNOWN);
  const facts = [...(context?.progress.knownFacts ?? [])].reverse();
  if (knows) facts.push({ id: 'mother', title: '小 A 失踪已经好几年了。', source: '微信 · 母亲', summary: '', status: 'read' });
  const writing = page === '我的笔记';
  const notes = facts.filter(item => item.status === 'noted');
  const sources = facts.filter(item => item.status !== 'noted');
  const groups = [
    { heading: '还没想明白', items: notes.filter(item => item.id === 'NOTE_A1_E_001') },
    { heading: '随手记下', items: notes.filter(item => item.id !== 'NOTE_A1_E_001') },
    { heading: '看过的材料', items: sources },
  ];

  return <section className="notepad-app journal" aria-label="随记">
    <nav className="investigation-hub__tabs" aria-label="随记内容">
      {['我的笔记', '线索记录', '设置与存档'].map(label =>
        <button type="button" key={label} aria-pressed={page === label} onClick={() => setPage(label)}>{label}</button>)}
    </nav>
    {page === '设置与存档' ? <SettingsPanel manager={manager} /> :
      <div className="journal-pages" data-writing={writing}>
        {writing && <div className="journal-paper">
          <label htmlFor="notepad-user-text">{date}<span>我的笔记</span></label>
          <textarea id="notepad-user-text" value={text} onChange={event => manager.setNotepadUserText(event.target.value)}
            spellCheck={false} placeholder="记下自己的想法…" />
        </div>}
        <section key={page} className="notepad-auto journal-records" aria-label="线索记录">
          {resume && context?.onContinueInvestigation && <button type="button" className="investigation-hub__continue" onClick={context.onContinueInvestigation}>{resume} →</button>}
          {!facts.length && <div className="journal-empty">
            <h3>线索记录</h3>
            <p>还没记下什么</p>
          </div>}
          {groups.map(({ heading, items }) => items.length > 0 && <section key={heading}>
            <h3>{heading}</h3>
            {items.map(item => <article key={item.id}>
              {item.status !== 'noted' && <h4>{item.title}</h4>}
              {item.summary && <p>{item.summary}</p>}
              <small>{item.status === 'noted' ? item.title : item.source}</small>
            </article>)}
          </section>)}
        </section>
      </div>}
  </section>;
}
