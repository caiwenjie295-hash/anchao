import { describe, expect, it } from 'vitest';
import { createDefaultState } from '../core/defaultState';
import { MOM_TRIGGERED_FLAG } from '../data/wechatData';
import { desktopWindow, storyClock } from './desktop';

describe('first act desktop', () => {
  it('uses evidence milestones, and rolls over on the trip', () => {
    const state = createDefaultState();
    expect(storyClock(state)).toEqual({ date: '9月17日', time: '19:56' });
    const flags = state.game.flags;
    flags[MOM_TRIGGERED_FLAG] = true;
    expect(storyClock(state).time).toBe('20:00');
    flags.FLAG_A1_MAIL_XIAOA_OPENED = true;
    expect(storyClock(state).time).toBe('20:12');
    flags.FLAG_A1_NEWS_FOUND = true;
    expect(storyClock(state).time).toBe('20:26');
    flags.FLAG_A1_ROUTE_INFO_FOUND = true;
    expect(storyClock(state).time).toBe('21:03');
    state.game.phase = 'F';
    expect(storyClock(state).time).toBe('21:37');
    state.game.phase = 'I';
    expect(storyClock(state)).toEqual({ date: '9月18日', time: '19:08' });
  });

  it('expands original defaults on first use and preserves manual adjustments', () => {
    const win = createDefaultState().desktop.windows.browser;
    win.status = 'normal';
    const viewport = { width: 1280, height: 800 };
    expect(desktopWindow(win, viewport).bounds).toEqual({ x: 110, y: 32, width: 1100, height: 672 });
    expect(desktopWindow(win, { width: 390, height: 720 }).bounds).toEqual({ x: 0, y: 0, width: 390, height: 656 });
    win.bounds.x += 1;
    expect(desktopWindow(win, viewport)).toBe(win);
  });
});
