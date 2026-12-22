import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultState } from '../../core/defaultState';
import { EventBus } from '../../core/eventBus';
import { StateManager } from '../../core/stateManager';
import { messageById } from '../../data/wechatData';
import { SchoolInvestigation } from './SchoolInvestigation';

function makeManager() {
  const state = createDefaultState();
  state.game.act = 2;
  state.game.phase = 'A2_T04';
  state.game.flags = {
    FLAG_A1_COMPLETE: true,
    FLAG_A1_SS_FOUND: true,
    FLAG_A2_TALES_SORTED: true,
    FLAG_A2_TRANSFER_RULE_INFERRED: true,
  };
  state.modules.act2Research.stage = 'tales';
  state.modules.act2Research.tales = { ...state.modules.act2Research.tales, sorted: true, inferenceAcknowledged: true };
  const manager = new StateManager(new EventBus(), state);
  manager.enterAct2School();
  return manager;
}

async function click(target: HTMLElement | null) {
  expect(target).not.toBeNull();
  await act(async () => { target!.click(); });
}

describe('T05 school evidence journey', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    container = document.createElement('div'); document.body.append(container); root = createRoot(container);
    if (typeof HTMLDialogElement !== 'undefined') {
      if (!HTMLDialogElement.prototype.showModal) HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
      if (!HTMLDialogElement.prototype.close) HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
    }
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });

  const tap = (selector: string) => click(container.querySelector(selector));
  const go = async (selector: string) => {
    await tap(selector);
    if (container.querySelector('[data-school-action="arrive"]')) await tap('[data-school-action="arrive"]');
  };

  it('recognizes the opening photo, finds the other photo on the field and keeps visits separate from evidence', async () => {
    const manager = makeManager();
    await act(async () => { root.render(<SchoolInvestigation manager={manager} />); });
    expect(container.querySelector('[data-message-id="CHAT_A2_T05_004"] img')?.getAttribute('alt')).toBe(messageById.get('CHAT_A2_T05_004')?.content);
    await go('[data-walk-to="yard"]');
    await go('[data-walk-to="field"]');
    expect(container.querySelector('[data-message-id="CHAT_A2_T05_007"]')).not.toBeNull();
    await tap('[data-school-action="map"]');
    await go('[data-destination="notice"]');
    await go('[data-walk-to="office"]');
    expect(manager.getState().game.flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN).not.toBe(true);
    await tap('[data-school-pin="teacher"]');
    expect(manager.getState().game.flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN).toBe(true);
    expect(manager.getState().game.flags.FLAG_A2_SCORE_CHANGE_KNOWN).not.toBe(true);
  });

  it('lets the player read the grades first, ask a different question, compare and continue to the browser', async () => {
    const manager = makeManager();
    const onReturnToDesktop = vi.fn();
    await act(async () => { root.render(<SchoolInvestigation manager={manager} onReturnToDesktop={onReturnToDesktop} />); });
    await go('[data-walk-to="yard"]');
    await go('[data-school-pin="honor"]');
    await tap('[data-school-pin="results"]');
    expect([...container.querySelectorAll('[data-school-ranks] strong')].map(x => x.textContent)).toEqual(['600','400','300','130','88','53','20']);
    expect(manager.getState().game.flags.FLAG_A2_QIMING_NAME_FOUND).not.toBe(true);
    const trend = container.querySelector('[data-school-ranks] svg');
    expect(trend?.getAttribute('aria-hidden')).toBe('true');
    const marks = Array.from(trend!.querySelectorAll('circle'), dot => Number(dot.getAttribute('cy')));
    expect(marks).toHaveLength(7);
    expect(marks).toEqual([...marks].sort((a, b) => b - a));
    await tap('[data-school-action="thanks"]');
    expect(document.activeElement).toBe(container.querySelector('[data-evidence-id="qiming-thankyou"]'));
    expect(manager.getState().game.flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN).not.toBe(true);
    await go('[data-walk-to="office"]');
    await tap('[data-school-pin="teacher"]');
    expect(container.querySelector('.walk-question')?.textContent).toContain('名次');
    await go('[data-walk-to="classroom"]');
    await tap('[data-school-pin="notebook"]');
    await tap('[data-school-action="compare"]');
    const scene = container.querySelector<HTMLElement>('.investigation-shell__scene')!;
    manager.setNotepadUserText("原先的手记");
    scene.scrollTop = 360;
    await tap('[data-school-action="confirm-symbol"]');
    expect(container.querySelector('[data-school-step="compare"]')).not.toBeNull();
    await tap('[data-school-action="continue"]');
    expect(scene.scrollTop).toBe(0);
    await tap('[data-paper="ranks"]');
    expect(container.querySelector('[data-action-id="A2_T05_CONFIRM_TIMELINE"]')).toBeNull();
    await tap('[data-quote="grades"]');
    expect(container.querySelector('.walk-folio__margin')?.textContent).toContain('可以复查的数字');
    await tap('[data-quote="leave"]');
    expect(container.querySelector('.walk-folio__margin')?.textContent).toContain('中间隔了一段');
    expect(manager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED).not.toBe(true);
    await tap('[data-action-id="A2_T05_CONFIRM_TIMELINE"]');
    expect(manager.getState().modules.notepad.userText).toMatch(/^原先的手记[\s\S]*中间隔了一段/);
    expect(manager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED).toBe(true);
    expect(container.querySelector('[data-action-id="A2_T05_TO_QIMING"]')).toBeNull();
    await tap('[data-school-topic="students"]');
    await tap('.walk-talk__stay');
    expect(container.querySelector('[data-school-step="place"]')).not.toBeNull();
    await tap('.walk-place__notes .walk-primary');
    expect(container.querySelector('[data-school-topic="students"]')?.getAttribute('aria-pressed')).toBe('true');
    await tap('[data-action-id="A2_T05_TO_QIMING"]');
    expect(manager.getState().modules.act2Research.stage).toBe('school');
    expect(manager.getState().desktop.activeAppId).toBe('browser');
    expect(onReturnToDesktop).toHaveBeenCalledOnce();
  });

  it('keeps a notebook-first comparison and leads back to missing testimony', async () => {
    const manager = makeManager();
    manager.visitAct2SchoolArea('AREA_A2_T05_XIAOA_CLASSROOM');
    await act(async () => { root.render(<SchoolInvestigation manager={manager} />); });
    await tap('[data-school-pin="notebook"]');
    await tap('[data-school-action="compare"]');
    await tap('[data-school-action="confirm-symbol"]');
    expect(manager.getState().modules.act2Research.school.symbolMatchConfirmed).toBe(true);
    await tap('[data-school-action="continue"]');
    expect(container.querySelector('[data-walk-to="office"]')).not.toBeNull();
    expect(container.querySelector('[data-school-inference]')).toBeNull();
  });

  it('resumes a partial saved investigation at its furthest read step after unmounting', async () => {
    const manager = makeManager();
    manager.visitAct2SchoolArea('AREA_A2_T05_TEACHER_OFFICE');
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_TEACHER');
    manager.acknowledgeAct2TeacherAccount();
    manager.visitAct2SchoolArea('AREA_A2_T05_HONOR_ROLL');
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_RANKS');
    manager.readAct2SchoolRanks();
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_QIMING_TEXT');
    manager.readAct2QimingTestimonial();
    await act(async () => { root.render(<SchoolInvestigation manager={manager} />); });
    expect(container.querySelector('[data-school-step="results"]')).not.toBeNull();
    await act(async () => { root.render(null); });
    await act(async () => { root.render(<SchoolInvestigation manager={manager} />); });
    expect(container.querySelector('[data-school-step="results"]')).not.toBeNull();
    expect(container.querySelector('[data-school-go="notebook"]')).toBeNull();
  });

  it('keeps old read sources when a saved confirmed comparison enters judgment, without auto-selecting an inference', async () => {
    const manager = makeManager();
    manager.visitAct2SchoolArea('AREA_A2_T05_TEACHER_OFFICE');
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_TEACHER'); manager.acknowledgeAct2TeacherAccount();
    manager.visitAct2SchoolArea('AREA_A2_T05_HONOR_ROLL');
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_RANKS'); manager.readAct2SchoolRanks();
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_QIMING_TEXT'); manager.readAct2QimingTestimonial();
    manager.visitAct2SchoolArea('AREA_A2_T05_XIAOA_CLASSROOM');
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_SCHOLAR_NOTE'); manager.inspectAct2SchoolNotebook(); manager.confirmAct2SchoolSymbolMatch();
    const preJudgment = manager.getState();
    preJudgment.modules.act2Research.school.selectedEvidenceIds = [];
    preJudgment.modules.act2Research.school.selectedInferenceId = null;
    await act(async () => { root.render(<SchoolInvestigation manager={manager} />); });
    expect(container.querySelector('[data-school-step="compare"]')).not.toBeNull();
    await click(container.querySelector('[data-school-action="continue"]'));
    expect(container.querySelector('[data-school-step="judgment"]')).not.toBeNull();
    expect(manager.getState().modules.act2Research.school.selectedEvidenceIds).toEqual(['teacher-account', 'rank-record', 'qiming-thankyou']);
    expect(manager.getState().modules.act2Research.school.selectedInferenceId).toBeNull();
  });

  it('opens and closes original material images with focus restoration and shows a transcript if an image fails', async () => {
    const manager = makeManager();
    manager.visitAct2SchoolArea('AREA_A2_T05_TEACHER_OFFICE');
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_TEACHER'); manager.acknowledgeAct2TeacherAccount();
    manager.visitAct2SchoolArea('AREA_A2_T05_HONOR_ROLL');
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_RANKS'); manager.readAct2SchoolRanks();
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_QIMING_TEXT'); manager.readAct2QimingTestimonial();
    await act(async () => { root.render(<SchoolInvestigation manager={manager} />); });
    const opener = container.querySelector<HTMLButtonElement>('.school-journey__results-original .school-journey__original-open');
    await click(opener);
    const dialog = container.querySelector<HTMLDialogElement>('.school-journey__image-dialog');
    expect(dialog?.hasAttribute('open')).toBe(true);
    await click(dialog?.querySelector('button[aria-label="关闭原件"]') ?? null);
    expect(dialog?.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(opener);
    const rankImage = container.querySelector<HTMLImageElement>('.school-journey__results-original img');
    await act(async () => { rankImage?.dispatchEvent(new Event('error', { bubbles: false })); });
    expect(container.textContent).toContain('原件暂时无法显示');
    expect(container.querySelector('[data-school-ranks]')?.textContent).toContain('600');
  });
});
