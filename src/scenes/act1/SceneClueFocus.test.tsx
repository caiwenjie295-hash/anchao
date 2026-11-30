import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hotspotById } from '../../data/sceneData';
import { SceneClueFocus } from './SceneClueFocus';

describe('SceneClueFocus', () => {
  let container: HTMLDivElement;
  let root: Root;
  let launcher: HTMLButtonElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    launcher = document.createElement('button');
    launcher.textContent = '查看观察';
    document.body.append(launcher);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    launcher.remove();
  });

  it('uses the current background as a positioned local close-up and supports keyboard dismissal', async () => {
    const hotspot = hotspotById.get('HOTSPOT_A1_G_001');
    const onClose = vi.fn();
    expect(hotspot).toBeDefined();
    await act(async () => {
      root.render(<SceneClueFocus hotspot={hotspot!} backgroundSrc="/scene.png" onClose={onClose} />);
    });

    const closeButton = container.querySelector<HTMLButtonElement>('button');
    const image = container.querySelector<HTMLImageElement>('.scene-clue-focus__image--crop img');
    expect(closeButton?.textContent).toContain('关闭特写');
    expect(document.activeElement).toBe(closeButton);
    expect(image?.style.transform).toContain('translate(49.5%, 50.625%) scale(2.25)');

    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('uses the remapped position for a hotspot on a replacement full-scene image', async () => {
    const hotspot = hotspotById.get('HOTSPOT_A1_G_004');
    expect(hotspot).toBeDefined();
    await act(async () => {
      root.render(<SceneClueFocus hotspot={hotspot!} backgroundSrc="/full-scene.webp" cropFocusPoint={{ x: 0.22, y: 0.8 }} onClose={() => undefined} />);
    });
    const image = container.querySelector<HTMLImageElement>('.scene-clue-focus__image--crop img');
    expect(image?.getAttribute('src')).toBe('/full-scene.webp');
    expect(image?.style.transform).toContain('translate(63%, -67.5%) scale(2.25)');
  });

  it('prints the selected wall inscription over the original-photo crop', async () => {
    const hotspot = hotspotById.get('HOTSPOT_A1_H_001');
    expect(hotspot).toBeDefined();
    await act(async () => {
      root.render(<SceneClueFocus hotspot={hotspot!} backgroundSrc="/cave-wall.png" onClose={() => undefined} />);
    });
    expect(container.querySelector('.scene-clue-focus__mark-overlay')?.textContent).toBe('2017·小林');
    expect(container.querySelector('.scene-clue-focus__image--crop img')?.getAttribute('src')).toBe('/cave-wall.png');
  });

  it('prefers a hotspot-specific image when one is available and allows backdrop dismissal', async () => {
    const hotspot = hotspotById.get('HOTSPOT_A1_H_014');
    const onClose = vi.fn();
    expect(hotspot).toBeDefined();
    await act(async () => {
      root.render(<SceneClueFocus hotspot={hotspot!} imageSrc="/close-up.png" backgroundSrc="/scene.png" onClose={onClose} />);
    });

    const image = container.querySelector<HTMLImageElement>('.scene-clue-focus__image--independent img');
    expect(image?.dataset.assetId).toBe('IMG_A1_H_002');
    expect(image?.getAttribute('src')).toBe('/close-up.png');
    await act(async () => { container.querySelector<HTMLElement>('.scene-clue-focus')?.click(); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('traps keyboard focus and restores it to the caller when the detail closes', async () => {
    const hotspot = hotspotById.get('HOTSPOT_A1_G_001');
    expect(hotspot).toBeDefined();
    launcher.focus();
    await act(async () => {
      root.render(<SceneClueFocus hotspot={hotspot!} backgroundSrc="/scene.png" onClose={() => undefined} />);
    });
    const closeButton = container.querySelector<HTMLButtonElement>('.scene-clue-focus__header button');
    expect(document.activeElement).toBe(closeButton);

    const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    await act(async () => { document.dispatchEvent(tabEvent); });
    expect(tabEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(closeButton);

    await act(async () => { root.render(null); });
    expect(document.activeElement).toBe(launcher);
  });

});
