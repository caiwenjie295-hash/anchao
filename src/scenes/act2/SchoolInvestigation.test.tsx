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

  it('shows the before-change originals, reads each source on entry, and exposes no future step early', async () => {
    const manager = makeManager();
    await act(async () => { root.render(<SchoolInvestigation manager={manager} />); });
    expect(container.querySelector('[data-school-step="memory"]')).not.toBeNull();
    expect([...container.querySelectorAll<HTMLElement>('.school-journey__memory-photo')].map((photo) => photo.dataset.messageId)).toEqual(['CHAT_A2_T05_004', 'CHAT_A2_T05_007']);
    for (const id of ['CHAT_A2_T05_003', 'CHAT_A2_T05_012', 'CHAT_A2_T05_013', 'CHAT_A2_T05_015']) {
      expect(container.querySelector(`[data-message-id="${id}"]`)?.textContent).toContain(messageById.get(id)?.content);
    }
    expect(manager.getState().game.flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN).toBeUndefined();

    await click(container.querySelector('[data-school-action="continue"]'));
    expect(container.querySelector('[data-school-step="teacher"]')).not.toBeNull();
    expect(manager.getState().game.flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN).toBe(true);
    expect(container.querySelector('[data-school-go="results"]')).toBeNull();
    expect(container.querySelector('[data-school-go="notebook"]')).toBeNull();

    await click(container.querySelector('[data-school-action="continue"]'));
    expect(container.querySelector('[data-school-step="results"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-school-ranks] strong')).toHaveLength(7);
    expect([...container.querySelectorAll('[data-school-ranks] strong')].map((rank) => rank.textContent)).toEqual(['600', '400', '300', '130', '88', '53', '20']);
    expect(container.querySelector('[data-evidence-id="qiming-thankyou"]')).not.toBeNull();
    expect(container.querySelector('[data-school-go="notebook"]')).toBeNull();
    expect(manager.getState().game.flags.FLAG_A2_SCORE_CHANGE_KNOWN).toBe(true);
    expect(manager.getState().game.flags.FLAG_A2_QIMING_NAME_FOUND).toBe(true);
  });

  it('allows reached-step navigation and returns from a confirmed comparison to judgment', async () => {
    const manager = makeManager();
    const onReturnToDesktop = vi.fn();
    await act(async () => { root.render(<SchoolInvestigation manager={manager} onReturnToDesktop={onReturnToDesktop} />); });
    for (let index = 0; index < 4; index += 1) await click(container.querySelector('[data-school-action="continue"]'));
    expect(container.querySelector('[data-school-step="compare"]')).not.toBeNull();
    const scene = container.querySelector<HTMLElement>('.investigation-shell__scene')!;
    scene.scrollTop = 360;
    await click(container.querySelector('[data-school-action="confirm-symbol"]'));
    expect(scene.scrollTop).toBe(0);
    expect(manager.getState().modules.act2Research.school.symbolMatchConfirmed).toBe(true);
    expect(container.querySelector('[data-school-step="judgment"]')).not.toBeNull();
    expect(manager.getState().modules.act2Research.school.selectedEvidenceIds).toEqual(['teacher-account', 'rank-record', 'qiming-thankyou']);

    await click(container.querySelector('[data-school-inference="qiming-caused-change"]'));
    const confirm = () => container.querySelector<HTMLButtonElement>('[data-action-id="A2_T05_CONFIRM_TIMELINE"]');
    expect(confirm()?.dataset.actionState).toBe('blocked');
    expect(confirm()?.disabled).toBe(true);
    await click(container.querySelector('[data-school-inference="bounded-timeline"]'));
    expect(confirm()?.dataset.actionState).toBe('ready');
    await click(confirm());
    expect(manager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED).toBe(true);
    expect(container.querySelector('[data-school-step="complete"]')).not.toBeNull();

    await click(container.querySelector('[data-school-go="compare"]'));
    expect(container.querySelector('[data-school-step="compare"]')).not.toBeNull();
    const resume = container.querySelector<HTMLButtonElement>('.t05-comparison__decision [data-school-action="continue"]');
    expect(resume?.textContent).toContain('返回判断');
    await click(resume);
    expect(container.querySelector('[data-school-step="judgment"]')).not.toBeNull();
    const changedInference = container.querySelector<HTMLButtonElement>('[data-school-inference="qiming-caused-change"]');
    expect(changedInference?.disabled).toBe(true);
    await click(changedInference);
    expect(manager.getState().modules.act2Research.school.selectedInferenceId).toBe('bounded-timeline');

    await click(container.querySelector('[data-school-go="teacher"]'));
    expect(container.querySelector('[data-school-go="judgment"]')).not.toBeNull();
    await click(container.querySelector('[data-school-go="judgment"]'));
    expect(container.querySelector('[data-school-step="judgment"]')).not.toBeNull();
    await click(container.querySelector('[data-school-go="complete"]'));
    await click(container.querySelector('[data-action-id="A2_T05_TO_QIMING"]'));
    expect(manager.getState().game.phase).toBe('A2_T06');
    expect(manager.getState().desktop.activeAppId).toBe('browser');
    expect(onReturnToDesktop).toHaveBeenCalledOnce();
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
    await click(container.querySelector('[data-school-go="compare"]'));
    await click(container.querySelector('[data-school-action="continue"]'));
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
