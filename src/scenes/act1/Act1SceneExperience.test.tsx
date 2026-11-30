import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stateManager } from '../../core/stateManager';
import { act1Scenes } from '../../data/sceneData';
import { Act1SceneExperience } from './Act1SceneExperience';

describe('Act1SceneExperience transitions', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    stateManager.resetProgress();
    stateManager.setPhase('F');
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    stateManager.resetProgress();
  });

  it('runs the provided transition callback once for departure and scene advance', async () => {
    const runTransition = vi.fn((action: () => void) => action());
    const startJourney = vi.spyOn(stateManager, 'startJourney');
    await act(async () => { root.render(<Act1SceneExperience state={stateManager.getState()} onSceneTransition={runTransition} />); });
    expect(container.textContent).toContain('前往鸡公岭');
    await act(async () => { container.querySelector<HTMLButtonElement>('.journey-transition button:not(.investigation-progress-trigger)')?.click(); });

    expect(runTransition).toHaveBeenCalledTimes(1);
    expect(startJourney).toHaveBeenCalledTimes(1);
    expect(stateManager.getState().modules.scene.currentSceneId).toBe(act1Scenes[0].id);

    for (const flagId of act1Scenes[0].requiredFlagIds) stateManager.setFlag(flagId, true);
    await act(async () => { root.render(<Act1SceneExperience state={stateManager.getState()} onSceneTransition={runTransition} />); });
    await act(async () => { container.querySelector<HTMLButtonElement>('.scene-continue')?.click(); });

    expect(runTransition).toHaveBeenCalledTimes(2);
    expect(stateManager.getState().modules.scene.currentSceneId).toBe(act1Scenes[0].nextSceneId);
  });

  it('executes the original action directly when no transition callback is supplied', async () => {
    await act(async () => { root.render(<Act1SceneExperience state={stateManager.getState()} />); });
    await act(async () => { container.querySelector<HTMLButtonElement>('.journey-transition button:not(.investigation-progress-trigger)')?.click(); });
    expect(stateManager.getState().modules.scene.journeyStarted).toBe(true);
    expect(stateManager.getState().modules.scene.currentSceneId).toBe(act1Scenes[0].id);
  });

  it('lets the player return to the still-readable materials without starting the journey', async () => {
    const onCancel = vi.fn();
    const startJourney = vi.spyOn(stateManager, 'startJourney');
    await act(async () => { root.render(<Act1SceneExperience state={stateManager.getState()} onCancelJourneyIntro={onCancel} />); });
    const cancel = [...container.querySelectorAll<HTMLButtonElement>('.journey-transition button')].find((button) => button.textContent?.includes('暂不出发'));
    expect(cancel).not.toBeNull();
    await act(async () => { cancel!.click(); });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(startJourney).not.toHaveBeenCalled();
    expect(stateManager.getState().game.phase).toBe('F');
    expect(stateManager.getState().modules.scene.journeyStarted).toBe(false);
  });

  it('lets Escape cancel the departure introduction without starting the journey', async () => {
    const onCancel = vi.fn();
    await act(async () => { root.render(<Act1SceneExperience state={stateManager.getState()} onCancelJourneyIntro={onCancel} />); });
    const intro = container.querySelector<HTMLElement>('.journey-transition');
    await act(async () => { intro!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(stateManager.getState().modules.scene.journeyStarted).toBe(false);
  });

  it('uses the zoomable photo viewport and only offers a temporary hint after twenty seconds', async () => {
    vi.useFakeTimers();
    stateManager.startJourney(act1Scenes[0].id);
    await act(async () => { root.render(<Act1SceneExperience state={stateManager.getState()} />); });
    expect(container.textContent).not.toContain('需要提示？');
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    const hint = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent === '需要提示？');
    expect(hint).not.toBeUndefined();
    const stateBeforeHint = stateManager.getState().modules.scene.inspectedHotspotIds;
    await act(async () => { hint!.click(); });
    expect(stateManager.getState().modules.scene.inspectedHotspotIds).toEqual(stateBeforeHint);
    expect(container.querySelector('.photo-viewport__marker--hinted')).not.toBeNull();
    vi.useRealTimers();
  });

  it('retries the full-scene source first after both it and the original photo fail', async () => {
    stateManager.startJourney(act1Scenes[0].id);
    await act(async () => { root.render(<Act1SceneExperience state={stateManager.getState()} />); });
    const photo = () => container.querySelector<HTMLImageElement>('.photo-viewport__plane img')!;
    expect(photo().getAttribute('src')).toContain('IMG_A1_G_001');
    expect(photo().getAttribute('src')).toContain('ux-photo-full-20261115');

    await act(async () => { photo().dispatchEvent(new Event('error')); });
    expect(photo().getAttribute('src')).toContain('compressed');
    expect(photo().getAttribute('src')).not.toContain('ux-photo-full-20261115');

    await act(async () => { photo().dispatchEvent(new Event('error')); });
    const retry = container.querySelector<HTMLButtonElement>('.photo-viewport__retry');
    expect(retry?.textContent).toBe('重试加载照片');
    await act(async () => { retry!.click(); });
    expect(photo().getAttribute('src')).toContain('ux-photo-full-20261115');
    expect(photo().getAttribute('src')).toContain('retry=1');
  });
});
