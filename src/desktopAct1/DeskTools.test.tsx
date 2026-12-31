import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import App from '../App';
import { backgroundMusicPlayer } from '../media/backgroundMusicPlayer';
import { stateManager } from '../core/stateManager';
import { MOM_READ_FLAG, XIAOA_MISSING_KNOWN_FLAG } from '../data/wechatData';

it('keeps the desktop exploratory and only acknowledges a visible message after following the notice', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let showMessage: (() => void) | undefined;
  vi.stubGlobal('IntersectionObserver', class {
    constructor(private notify: (entries: Partial<IntersectionObserverEntry>[]) => void) {}
    observe() { showMessage = () => this.notify([{ isIntersecting: true, intersectionRatio: 1 }]); }
    disconnect() {}
  });
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  try {
    stateManager.acknowledgeStoryTransition('TRANSITION_A1_INTRO');
    await act(async () => root.render(<App />));
    expect(host.querySelector('.desktop-task-card')).toBeNull();
    expect(host.querySelectorAll('.desktop-icon')).toHaveLength(6);
    expect(host.querySelector('.desk-notice')).toBeNull();
    expect(document.querySelector<HTMLAudioElement>('audio[data-background-music]')?.src).toContain('music.mp3');
    const input = document.createElement('input');
    host.append(input);
    const pressH = (el: Element) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true }));
    await act(async () => { pressH(input); });
    expect(host.querySelector('.investigation-progress[open]')).toBeNull();
    expect(document.querySelector('.desk-thought')?.textContent).toBe('');
    await act(async () => { pressH(host); });
    expect(host.querySelector('.investigation-progress[open]')).toBeNull();
    expect(document.querySelector('.desk-thought')?.textContent).toContain('微信');
    expect(document.querySelector('.desk-thought')?.textContent).not.toMatch(/母亲|小 A/);
    await act(async () => { vi.advanceTimersByTime(35_000); });
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(play.mock.instances.some(audio => audio instanceof HTMLMediaElement && audio.src.includes('message.wav'))).toBe(true);
    const notice = host.querySelector<HTMLButtonElement>('.desk-notice-content')!;
    expect(notice.textContent).toContain('母亲');
    expect(notice.textContent).not.toContain('失踪');
    await act(async () => { await backgroundMusicPlayer.setEnabled(false); });
    play.mockClear();
    await act(async () => notice.click());
    expect(play).not.toHaveBeenCalled();
    expect(host.querySelector('.wechat-chat h3')?.textContent).toBe('母亲');
    expect(host.querySelectorAll('[data-unread]')).toHaveLength(2);
    expect(stateManager.getState().game.flags[MOM_READ_FLAG]).not.toBe(true);
    expect(stateManager.getState().game.flags[XIAOA_MISSING_KNOWN_FLAG]).not.toBe(true);
    await act(async () => showMessage!());
    expect(host.querySelector('[data-unread]')).toBeNull();
    expect(stateManager.getState().game.flags[MOM_READ_FLAG]).toBe(true);
    await act(async () => { await backgroundMusicPlayer.setEnabled(true); });
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});
