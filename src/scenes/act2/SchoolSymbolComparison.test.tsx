import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultState } from '../../core/defaultState';
import { EventBus } from '../../core/eventBus';
import { StateManager } from '../../core/stateManager';
import { SchoolSymbolComparison } from './SchoolSymbolComparison';

function makeManager({ firstSceneRead = true, alreadyConfirmed = false } = {}) {
  const state = createDefaultState(); state.game.act = 2; state.game.phase = 'A2_T05';
  state.game.flags = { FLAG_A1_SS_FOUND: firstSceneRead, FLAG_A2_SCHOOL_ENTERED: true, FLAG_A2_TRANSFER_RULE_INFERRED: true, FLAG_A2_SCHOOL_SS_FOUND: true };
  state.modules.act2Research.stage = 'school';
  state.modules.act2Research.school.inspectedHotspotIds = ['HOTSPOT_A2_T05_SCHOLAR_NOTE'];
  state.modules.act2Research.school.symbolMatchConfirmed = alreadyConfirmed;
  return new StateManager(new EventBus(), state);
}

async function click(target: HTMLElement | null) {
  expect(target).not.toBeNull();
  await act(async () => { target!.click(); });
}

describe('T05 school symbol comparison', () => {
  let container: HTMLDivElement; let root: Root;
  beforeEach(() => { container = document.createElement('div'); document.body.append(container); root = createRoot(container); });
  afterEach(() => { act(() => root.unmount()); container.remove(); });

  it('keeps source inspection, side-by-side zoom and adjustable overlap, with side-view confirmation', async () => {
    const manager = makeManager();
    await act(async () => { root.render(<SchoolSymbolComparison manager={manager} onClose={() => undefined} />); });
    expect(container.querySelector('[data-asset-id="IMG_A1_H_003"]')).not.toBeNull();
    expect(container.querySelector('[data-asset-id="IMG_A2_SCHOOL_NOTE_001"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="山洞图案缩放"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="笔记图案缩放"]')).not.toBeNull();
    const confirm = container.querySelector<HTMLButtonElement>('[data-school-action="confirm-symbol"]');
    expect(confirm?.disabled).toBe(false);
    await click(confirm);
    expect(manager.getState().modules.act2Research.school.symbolMatchConfirmed).toBe(true);
    expect(manager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED).not.toBe(true);

    await click([...container.querySelectorAll<HTMLButtonElement>('[aria-pressed]')].find((button) => button.textContent?.includes('半透明重合')) ?? null);
    expect(container.querySelector('[aria-label="重合图案透明度"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="左右对齐"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="上下对齐"]')).not.toBeNull();
  });

  it('allows a bounded comparison from the overlay view without requiring pixel-perfect alignment', async () => {
    const manager = makeManager();
    await act(async () => { root.render(<SchoolSymbolComparison manager={manager} onClose={() => undefined} />); });
    await click([...container.querySelectorAll<HTMLButtonElement>('[aria-pressed]')].find((button) => button.textContent?.includes('半透明重合')) ?? null);
    expect(container.querySelector('[aria-label="重合图案透明度"]')).not.toBeNull();
    await click(container.querySelector('[data-school-action="confirm-symbol"]'));
    expect(manager.getState().modules.act2Research.school.symbolMatchConfirmed).toBe(true);
  });

  it('keeps the first-act evidence gate and offers a return to judgment after confirmation', async () => {
    const manager = makeManager({ firstSceneRead: false });
    await act(async () => { root.render(<SchoolSymbolComparison manager={manager} onClose={() => undefined} />); });
    expect(container.querySelector<HTMLButtonElement>('[data-school-action="confirm-symbol"]')?.disabled).toBe(true);
    expect(container.textContent).toContain('需要先读到第一幕山洞照片');

    const confirmedManager = makeManager({ alreadyConfirmed: true });
    const resume = vi.fn();
    await act(async () => { root.render(<SchoolSymbolComparison manager={confirmedManager} onClose={() => undefined} onContinueToJudgment={resume} />); });
    expect(container.querySelector('[data-school-action="confirm-symbol"]')).toBeNull();
    const continueButton = container.querySelector<HTMLButtonElement>('[data-school-action="continue"]');
    expect(continueButton?.textContent).toContain('返回判断');
    await click(continueButton);
    expect(resume).toHaveBeenCalledOnce();
  });
});
