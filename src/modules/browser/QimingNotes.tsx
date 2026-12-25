import { useSyncExternalStore } from 'react';
import { assetLoader } from '../../core/assetLoader';
import type { AppState } from '../../core/types';
import { schoolHotspotById } from '../../data/act2SchoolData';
import { getDesktopTaskPresentation } from '../../data/investigationProgressData';
import { OriginalPhoto } from '../../scenes/act2/schoolJourney/SchoolMaterials';
import './qimingDesk.css';

const wideViewport = '(min-width: 960px) and (min-height: 630px)';
const matches = () => window.matchMedia?.(wideViewport).matches ?? false;
function subscribe(onChange: () => void) {
  const media = window.matchMedia?.(wideViewport);
  media?.addEventListener?.('change', onChange);
  return () => media?.removeEventListener?.('change', onChange);
}
const noSubscription = () => () => {};
const noMatch = () => false;

export function useQimingDesk(state: AppState) {
  const stage = state.modules.act2Research.stage;
  const active = state.game.act === 2 && (stage === 'qiming' ||
    (stage === 'school' && state.game.flags.FLAG_A2_SS_MATCH_CONFIRMED === true && state.desktop.activeAppId === 'browser'));
  return useSyncExternalStore(active ? subscribe : noSubscription, active ? matches : noMatch, noMatch);
}

interface QimingNotesProps {
  state: AppState;
  openBrowser: () => void;
  openProgress?: (trigger: HTMLElement) => void;
}

/** Both names stay in view. A tab's own search context determines the highlighted line. */
export function QimingNotes({ state, openBrowser, openProgress }: QimingNotesProps) {
  const pending = state.modules.act2Research.stage === 'school';
  const task = pending ? {
    title: '查找公开资料',
    steps: [{ id: 'campus-search', label: '搜索小月提到的线索', complete: false }],
  } : getDesktopTaskPresentation(state);
  const discovered = state.game.flags.FLAG_A2_QIMING_NAME_FOUND === true;
  const thanks = schoolHotspotById.get('HOTSPOT_A2_T05_QIMING_TEXT');
  const original = 'IMG_A2_SCHOOL_QIMING_THANKS_001';
  const browserActive = state.desktop.activeAppId === 'browser';
  return <aside className="qiming-notes" aria-label={task.title}>
    <header>
      <span>第二幕 · 启明调查</span>
      {openProgress && <button type="button" aria-label="打开调查进度" onClick={event => openProgress(event.currentTarget)}>调查进度</button>}
    </header>
    <div className="qiming-notes__body">
      <h2>{task.title}{'completedCount' in task && <small aria-label={`已记录 ${task.completedCount} / ${task.totalCount}`}>{task.completedCount} / {task.totalCount}</small>}</h2>
      <ol aria-live="polite">
        {task.steps.map(step => <li key={step.id} data-step={step.id} data-complete={step.complete}>
          <i aria-hidden="true">{step.complete ? '✓' : ''}</i>{step.label}
        </li>)}
      </ol>
      {!browserActive && <button type="button" className="qiming-notes__resume" onClick={openBrowser}>打开浏览器</button>}
    </div>
    {discovered && thanks?.content && <figure className="qiming-notes__source">
      <OriginalPhoto assetId={original} src={assetLoader.get(original)?.src} alt={thanks.content} label="成绩单页下落款" />
      <figcaption>
        <span>高三成绩单 · 页下落款</span>
        <blockquote>“{thanks.content}”</blockquote>
      </figcaption>
    </figure>}
  </aside>;
}
