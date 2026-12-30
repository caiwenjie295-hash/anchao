import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultState } from '../../core/defaultState';
import { EventBus } from '../../core/eventBus';
import { StateManager } from '../../core/stateManager';
import type { Act3ActiveStage } from '../../core/types';
import { Act3Investigation } from './Act3Investigation';

describe('wide third-act investigation', () => {
  let container: HTMLElement;
  let root: Root;
  let manager: StateManager;
  const get = (selector: string) => {
    const element = container.querySelector<HTMLElement>(selector);
    if (!element) throw new Error('Missing ' + selector);
    return element;
  };
  const click = (selector: string) => act(async () => { get(selector).click(); });
  const current = () => manager.getState().modules.act3;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(min-width: 960px) and (min-height: 630px)' || query.includes('prefers-reduced-motion'),
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    localStorage.clear();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => { root.unmount(); });
    container.remove();
    vi.unstubAllGlobals();
  });

  async function mount(stage: Act3ActiveStage, number: string, inspected: string[] = []) {
    const state = createDefaultState();
    state.game.act = 3;
    state.game.phase = `A3_${stage}`;
    state.modules.act3.stage = stage;
    state.modules.act3.currentLensId = `LENS_A3_${stage}_${number}`;
    state.modules.act3.inspectedClueIds = inspected;
    manager = new StateManager(new EventBus(), state);
    await act(async () => { root.render(<Act3Investigation manager={manager} />); });
    const expectedRooms: Record<string, string> = {
      T00_001: 'ride', T00_005: 'trail', T00_006: 'shelter',
      T02_003: 'classroom', T02_005: 'classroom', T05_005: 'studio',
    };
    expect(get('.walk').dataset.room).toBe(expectedRooms[stage + '_' + number]);
    expect(get('.walk').dataset.act3Stage).toBe(stage);
    expect(get('.walk-world').dataset.car).toBe(String(stage === 'T00' && number === '001'));
    expect(container.querySelector('.walk-actor')).toBeNull();
    await act(async () => { get('.walk-back').dispatchEvent(new Event('error')); });
    const image = get('.photo-viewport__plane img');
    Object.defineProperties(image, { naturalWidth: { value: 1600 }, naturalHeight: { value: 900 } });
    await act(async () => { image.dispatchEvent(new Event('load')); });
  }

  it('locates the paper without reading, naming or collecting it', async () => {
    await mount('T05', '005', ['CLUE_A3_T05_PAPER_EDGE']);
    const point = get('[data-clue-id="CLUE_A3_T05_13ACK_PAPER"]');
    await click('.act3-investigation__field-record summary');
    await click('.field-notes__locate');
    expect(document.activeElement).toBe(point);
    expect(container.textContent).not.toMatch(/13aCK|老鼠、血|对照词表/);
    expect(current().inspectedClueIds).toEqual(['CLUE_A3_T05_PAPER_EDGE']);
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    await click('.field-action--forward button');
    expect(get('.act3-investigation__paper-transcript').textContent).toContain('13aCK');
    expect(get('.investigation-shell__operations').hasAttribute('inert')).toBe(true);
    await click('.investigation-detail__header button');
    expect(document.activeElement).toBe(point);
    expect(get('.act3-investigation__paper-compare summary').textContent).toBe('对照词表');
    expect(get('.field-action--forward button').dataset.actionId).toBe('A3_ROUTE_T05_005_006');
    expect(get('.field-routes [data-action-kind="story"]').dataset.actionState).toBe('ready');
  });

  it.each([
    ['003', '004', 'CLUE_A3_T02_BLACKBOARD'],
    ['005', '006', 'CLUE_A3_T02_SLOGAN_SPEAKER'],
  ])('keeps classroom observations reachable in the photo fallback at %s', async (from, to, clue) => {
    await mount('T02', from, from === '005' ? ['CLUE_A3_T02_BLACKBOARD'] : []);
    const move = `[data-action-id="A3_ROUTE_T02_${from}_${to}"]`;
    expect(get(move).dataset.actionState).toBe('blocked');
    await click('.field-routes summary');
    await click(move);
    expect(get('.field-reason').textContent).toContain('不能原路返回');
    expect(current().currentLensId).toBe('LENS_A3_T02_' + from);
    expect(current().inspectedClueIds).not.toContain(clue);
    await click('.field-reason button');
    expect(current().inspectedClueIds).toContain(clue);
    await click('.investigation-detail__header button');
    expect(get(move).dataset.actionState).toBe('ready');
    await click(move);
    expect(current().currentLensId).toBe('LENS_A3_T02_' + to);
  });

  it('keeps a later discovery out of the first route explanation', async () => {
    await mount('T00', '001');
    await click('.field-routes summary');
    await click('[data-action-id="A3_T00_LEAVE_AND_CONTINUE"]');
    const reason = get('.field-reason');
    expect(reason.textContent).not.toMatch(/电缆|排水沟/);
    expect(reason.querySelector('button')).toBeNull();
    expect(current().inspectedClueIds).toEqual([]);
    expect(get('.field-action--forward button').dataset.actionState).toBe('ready');
  });

  it('allows optional observations to be skipped and keeps the short way back at the cave', async () => {
    await mount('T00', '006', ['CLUE_A3_T00_CABLE_BREAK']);
    expect(get('.field-action--back button').dataset.actionId).toBe('A3_ROUTE_T00_006_005');
    expect(get('.field-routes [data-action-kind="return"]').dataset.actionId).toBe('A3_ROUTE_T00_006_003');
    await click('.field-action--forward button');
    expect(current().currentLensId).toBe('LENS_A3_T00_007');
    expect(current().inspectedClueIds).toEqual(['CLUE_A3_T00_CABLE_BREAK']);
  });

  it('does not advance while revealing a route reason, and restores the route toggle on Escape', async () => {
    await mount('T00', '005');
    await click('.field-routes summary');
    const route = get('[data-action-id="A3_ROUTE_T00_005_006"]');
    await act(async () => { route.focus(); route.click(); });
    expect(route.getAttribute('aria-expanded')).toBe('true');
    for (const open of [true, false]) {
      await act(async () => { route.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
      expect(container.querySelector('.field-reason')).toBeNull();
      expect(get('.field-routes').hasAttribute('open')).toBe(open);
    }
    expect(document.activeElement).toBe(get('.field-routes summary'));
    expect(current().inspectedClueIds).toEqual([]);
    expect(current().currentLensId).toBe('LENS_A3_T00_005');
  });
});
