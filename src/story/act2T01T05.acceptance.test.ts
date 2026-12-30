import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { EventBus } from '../core/eventBus';
import { loadState } from '../core/saveManager';
import { StateManager, stateManager } from '../core/stateManager';

describe('Second-act T05 acceptance: Xiaoyue to school scene', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    localStorage.clear(); stateManager.resetProgress();
    container = document.createElement('div'); document.body.append(container); root = createRoot(container);
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); });

  const click = async (selector: string) => act(async () => { (container.querySelector(selector) as HTMLElement).click(); });
  const clickText = async (text: string, selector = 'button') => {
    const target = [...container.querySelectorAll(selector)].find((item) => item.textContent?.includes(text));
    expect(target).toBeDefined(); await act(async () => { (target as HTMLElement).click(); });
  };

  it('gates Xiaoyue’s message until T04, enters only after the WeChat action and resumes from school after save', async () => {
    stateManager.setFlag('FLAG_A1_COMPLETE', true); stateManager.setFlag('FLAG_A1_SS_FOUND', true); stateManager.setFlag('FLAG_A2_OFFLINE_RESEARCH_NEEDED', true);
    stateManager.startSecondAct(); stateManager.setAct2Stage('bridge'); stateManager.setAct2Stage('library');
    stateManager.setFlag('FLAG_A2_BUMU_RULE_BASIC_KNOWN', true); stateManager.setAct2Stage('tales');
    for (const taleId of ['TALE_A2_T04_001', 'TALE_A2_T04_002', 'TALE_A2_T04_003']) { stateManager.readAct2Tale(taleId); stateManager.collectAct2Tale(taleId); }
    for (let index = 1; index <= 12; index += 1) stateManager.placeAct2TaleCard(`CARD_A2_T04_${String(index).padStart(3, '0')}`);
    stateManager.finishAct2TaleSorting(); stateManager.acknowledgeAct2TransferInference();
    await act(async () => { root.render(createElement(App)); });
    expect(container.querySelector('.act2-library')).not.toBeNull();
    await click('.investigation-shell__exit');
    await act(async () => { stateManager.openApp('wechat'); });
    await clickText('小月', '.wechat-conversation');
    expect(container.textContent).toContain('回高中看看');
    await click('.wechat-school-transition button');
    expect(stateManager.getState().game.phase).toBe('A2_T05');
    expect(stateManager.getState().modules.act2Research.stage).toBe('school');
    expect(container.querySelector('.school-journey')).not.toBeNull();
    expect(stateManager.getState().game.flags.FLAG_A2_SCHOOL_ENTERED).toBe(true);

    await click('.investigation-shell__exit');
    expect(container.querySelector('.act2-experience__continue')?.textContent).toBe('继续高中调查');
    const restored = new StateManager(new EventBus(), loadState()).getState();
    expect(restored.schemaVersion).toBe(13);
    expect(restored.modules.act2Research.stage).toBe('school');
    expect(restored.game.phase).toBe('A2_T05');
    expect(restored.game.flags.FLAG_A2_SCHOOL_ENTERED).toBe(true);

    await click('.act2-experience__continue');
    expect(container.querySelector('.school-journey')?.getAttribute('data-school-step')).toBe('memory');
    expect(stateManager.getState().game.flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN).not.toBe(true);
    expect(stateManager.getState().game.flags.FLAG_A2_SCORE_CHANGE_KNOWN).not.toBe(true);
    await click('[data-walk-to="yard"]');
    await click('[data-school-pin="notice"]');
    await click('[data-walk-to="office"]');
    await click('[data-school-pin="teacher"]');
    expect(container.querySelector('.school-journey')?.getAttribute('data-school-step')).toBe('teacher');
    expect(stateManager.getState().game.flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN).toBe(true);
    expect(stateManager.getState().game.flags.FLAG_A2_SCORE_CHANGE_KNOWN).not.toBe(true);
    expect(stateManager.getState().modules.notepad.autoEntryIds).toContain('NOTE_A2_T05_001');
    await click('[data-walk-to="honor"]');
    await click('[data-school-pin="results"]');
    await click('[data-school-action="thanks"]');
    expect(container.querySelector('.school-journey')?.getAttribute('data-school-step')).toBe('results');
    expect(container.querySelector('[data-asset-id="IMG_A2_SCHOOL_RANK_RECORD_001"]')).not.toBeNull();
    expect(container.querySelector('[data-asset-id="IMG_A2_SCHOOL_QIMING_THANKS_001"]')).not.toBeNull();
    expect(stateManager.getState().game.flags.FLAG_A2_SCORE_CHANGE_KNOWN).toBe(true);
    expect(stateManager.getState().game.flags.FLAG_A2_QIMING_NAME_FOUND).toBe(true);
    expect(stateManager.getState().game.flags.FLAG_A2_SCHOOL_SS_FOUND).not.toBe(true);
    await click('[data-walk-to="classroom"]');
    await click('[data-school-pin="notebook"]');
    expect(container.querySelector('.school-journey')?.getAttribute('data-school-step')).toBe('notebook');
    expect(stateManager.getState().game.flags.FLAG_A2_SCHOOL_SS_FOUND).toBe(true);
    expect(stateManager.getState().modules.act2Research.school.symbolMatchConfirmed).toBe(false);
    await click('[data-school-action="compare"]');
    expect(container.querySelector('.school-journey')?.getAttribute('data-school-step')).toBe('compare');
    expect(container.querySelector('.t05-comparison__side')).not.toBeNull();
    // The primary confirmation is visible in the initial side-by-side view.
    await click('[data-school-action="confirm-symbol"]');
    expect(stateManager.getState().modules.act2Research.school.symbolMatchConfirmed).toBe(true);
    expect(stateManager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED).not.toBe(true);
    await click('[data-school-action="continue"]');
    expect(container.querySelector('.school-journey')?.getAttribute('data-school-step')).toBe('judgment');
    expect(new Set(stateManager.getState().modules.act2Research.school.selectedEvidenceIds).size).toBe(3);
    await click('[data-quote="leave"]');
    await click('[data-paper="thanks"]');
    expect(stateManager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED).not.toBe(true);
    await click('[data-action-id="A2_T05_CONFIRM_TIMELINE"]');
    expect(stateManager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED).toBe(true);
    expect(stateManager.getState().modules.notepad.autoEntryIds).toContain('NOTE_A2_T05_004');
    expect(container.querySelector('.school-journey')?.getAttribute('data-school-step')).toBe('complete');
    expect(container.querySelector('.desktop')?.getAttribute('aria-hidden')).toBe('true');

    await click('[data-school-topic="center"]');
    await click('[data-school-topic="students"]');
    await click('[data-action-id="A2_T05_TO_QIMING"]');
    expect(container.querySelector('.school-journey')).toBeNull();
    expect(container.querySelector('.desktop')?.getAttribute('aria-hidden')).toBe('false');
    expect(container.querySelector('.desktop')?.hasAttribute('inert')).toBe(false);
    expect(stateManager.getState().modules.act2Research.stage).toBe('school');
    expect(container.querySelector<HTMLInputElement>('#browser-search')?.value).toBe('启明 经历');
    await click('.chacha-search__submit');
    expect(stateManager.getState().modules.act2Research.stage).toBe('qiming');
    expect(stateManager.getState().desktop.activeAppId).toBe('browser');
  });
});
