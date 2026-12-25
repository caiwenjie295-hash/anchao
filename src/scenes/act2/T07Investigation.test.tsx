import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultState } from '../../core/defaultState';
import { EventBus } from '../../core/eventBus';
import { StateManager } from '../../core/stateManager';
import { act2T07 } from '../../data/act2T07Data';
import { investigationAudio, readInvestigationAudioPreference } from '../../media/investigationAudio';
import { T07Investigation } from './T07Investigation';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('T07 archive investigation', () => {
  let container: HTMLDivElement;
  let root: Root;
  let manager: StateManager;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    const state = createDefaultState();
    state.game.act = 2;
    state.game.phase = 'A2_T07';
    state.modules.act2Research.stage = 'finale';
    manager = new StateManager(new EventBus(), state);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    localStorage.removeItem('anchao.ui.t07AmbientAudioEnabled');
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const flags = () => manager.getState().game.flags;
  const research = () => manager.getState().modules.act2Research.t07;
  const render = async (onEnterAct3?: () => void) => { await act(async () => root.render(<T07Investigation manager={manager} onEnterAct3={onEnterAct3} />)); };
  const query = <T extends HTMLElement>(selector: string) => {
    const element = container.querySelector<T>(selector);
    expect(element, selector).not.toBeNull();
    return element!;
  };
  const click = async (selector: string) => { await act(async () => query<HTMLButtonElement>(selector).click()); };
  const elapsed = async (ms: number) => { await act(async () => vi.advanceTimersByTime(ms)); };
  const view = () => query('.t07-finale').dataset.view;
  const readNote = (slot: 'photo' | 'video') => query(`[data-evidence="${slot}"]`).dataset.filled;

  const loadImage = async (image: HTMLImageElement) => {
    Object.defineProperties(image, {
      naturalWidth: { configurable: true, value: 1448 },
      naturalHeight: { configurable: true, value: 1086 },
    });
    await act(async () => { image.dispatchEvent(new Event('load')); });
  };

  const loadComparison = async () => {
    for (const image of container.querySelectorAll<HTMLImageElement>('.t07-finale__compare-grid .photo-viewport__plane img')) {
      await loadImage(image);
    }
  };

  const beginVideo = async (expectedResumeMs = 0) => {
    const element = query<HTMLVideoElement>('.t07-finale__screen');
    let paused = true;
    let readyState = 2;
    Object.defineProperties(element, {
      paused: { get: () => paused },
      readyState: { get: () => readyState },
      play: { value: async () => { paused = false; element.dispatchEvent(new Event('play')); } },
      pause: { value: () => { paused = true; element.dispatchEvent(new Event('pause')); } },
      load: { value: () => { readyState = 0; } },
    });
    await act(async () => {
      element.dispatchEvent(new Event('loadedmetadata'));
      element.dispatchEvent(new Event('loadeddata'));
    });
    expect(element.currentTime).toBe(expectedResumeMs / 1000);
    return element;
  };

  const openVideo = async () => { await click('.t07-finale__video-open'); return beginVideo(); };

  const seek = async (timeMs: number) => {
    const element = query<HTMLVideoElement>('.t07-finale__screen');
    const range = query<HTMLInputElement>('.t07-finale__seek');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(range, String(timeMs));
      range.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('seeked'));
    });
    expect(element.currentTime).toBe(timeMs / 1000);
  };

  const press = async (element: HTMLElement, key: string) => {
    await act(async () => { element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); });
  };

  const captureAt = async (timeMs: number) => {
    await seek(timeMs);
    await click('.t07-finale__capture');
  };

  it('keeps ambience as an optional setting and stops it before leaving', async () => {
    const setEnabled = vi.spyOn(investigationAudio, 'setEnabled').mockReturnValue(true);
    const stopAudio = vi.spyOn(investigationAudio, 'stop').mockImplementation(() => {});
    const onReturnToDesktop = vi.fn();
    await act(async () => root.render(<T07Investigation manager={manager} onReturnToDesktop={onReturnToDesktop} />));
    expect(query('.t07-notebook__settings button').getAttribute('aria-pressed')).toBe('false');
    await click('.t07-notebook__settings button');
    expect(setEnabled).toHaveBeenCalledWith(true);
    expect(readInvestigationAudioPreference()).toBe(true);
    await click('.investigation-shell__exit');
    expect(stopAudio).toHaveBeenCalled();
    expect(onReturnToDesktop).toHaveBeenCalledOnce();
  });

  it('offers the interview and photo in the site and records the photo only from its loaded mark', async () => {
    await render();
    expect(view()).toBe('archive');
    expect(query('.t07-site__head').textContent).toContain('媒体报道');
    expect(query('.t07-finale__video-open').getAttribute('aria-label')).toBe('打开采访视频');
    expect(container.querySelector('.t07-finale__photo-confirm')).toBeNull();
    await loadImage(query('.t07-site__photo img'));
    expect(readNote('photo')).toBe('false');
    await click('.t07-finale__photo-confirm');
    expect(flags().FLAG_A2_PROMO_PHOTO_SS_FOUND).toBe(true);
    expect(manager.getState().modules.notepad.autoEntryIds).toContain('NOTE_A2_T07_001');
    expect(readNote('photo')).toBe('true');
    expect(readNote('video')).toBe('false');
    expect(flags().FLAG_A2_QIMING_LOCATION_INFERRED).not.toBe(true);
  });

  it('captures from the timeline and restores keyboard focus through nested views', async () => {
    await render();
    await openVideo();
    await seek(9000);
    await press(query('.t07-finale__seek'), 's');
    await click('.t07-finale__screenshot-zoom');
    await press(query('.t07-finale__shot-dialog button'), 'Escape');
    expect(document.activeElement).toBe(query('.t07-finale__screenshot-zoom'));
    const compare = '[data-action-id="A2_T07_COMPARE_CAPTURE"]';
    await click(compare);
    await loadComparison();
    await click('.t07-compare__text-button');
    expect(document.activeElement).toBe(query('[data-feature]'));
    await press(query('[data-feature]'), 'Escape');
    expect(document.activeElement).toBe(query('.t07-compare__text-button'));
    await press(query('.t07-compare__text-button'), 'Escape');
    expect(document.activeElement).toBe(query(compare));
    await press(query(compare), 'Escape');
    expect(document.activeElement).toBe(query('.t07-finale__video-open'));
  });

  it('captures ordinary and matching media at the native playback time and only shows one compare action', async () => {
    await render();
    const media = await openVideo();
    expect(media.getAttribute('src')).toContain('qiming-interview.webm');
    expect(flags().FLAG_A2_PROMO_VIDEO_FOUND).toBe(true);
    await click('.t07-finale__capture');
    await captureAt(9000);
    expect(research().capturedAtMsByFrameId).toEqual({ FRAME_A2_T07_004: 0, FRAME_A2_T07_001: 9000 });
    expect(container.querySelectorAll('.t07-player__capture-tick')).toHaveLength(2);
    expect(container.querySelectorAll('.t07-finale__filmstrip-actions')).toHaveLength(1);
    expect(query('.t07-finale__filmstrip-select[aria-pressed="true"]').textContent).toBe('00:09.0');
    expect(research().playedSegmentIds).toEqual([]);
    expect(flags().FLAG_A2_PROMO_VIDEO_WATCHED).not.toBe(true);
  });

  it('honors a newer scrub while the comparison return is still loading', async () => {
    await render();
    await openVideo();
    await captureAt(5100);
    await click('[data-action-id="A2_T07_COMPARE_CAPTURE"]');
    await click('.t07-compare__back');
    const slider = query<HTMLInputElement>('.t07-finale__seek');
    const media = query<HTMLVideoElement>('.t07-finale__screen');
    expect(media.readyState).toBe(0);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(slider, '9000');
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(query<HTMLButtonElement>('.t07-finale__capture').disabled).toBe(true);
    await beginVideo(9000);
    expect(research().playedSegmentIds).toEqual([]);
    await press(slider, 's');
    expect(research().capturedAtMsByFrameId).toMatchObject({ FRAME_A2_T07_001: 9000, FRAME_A2_T07_002: 5100 });
  });

  it('keeps the transcript readable and restores keyboard control when retrying the interview', async () => {
    await render();
    const video = await openVideo();
    await seek(5100);
    await act(async () => video.dispatchEvent(new Event('error')));
    expect(query('.t07-player__error').textContent).toContain('暂时无法载入');
    expect(query<HTMLButtonElement>('.t07-player__lines button').disabled).toBe(true);
    expect(query('.t07-player__lines').textContent).toContain('00:08.8');
    await click('.t07-player__error + button');
    expect(document.activeElement).toBe(query('.t07-player'));
    await act(async () => video.dispatchEvent(new Event('loadedmetadata')));
    expect(video.currentTime).toBe(5.1);
    expect(research().playedSegmentIds).toEqual([]);
  });

  it('seeks on transcript choices and tracks only actual playback across the road and turn', async () => {
    await render();
    const media = await openVideo();
    await click('.t07-player__lines button:nth-child(2)');
    expect(media.currentTime).toBe(4);
    expect(research().playedSegmentIds).toEqual([]);
    await act(async () => media.dispatchEvent(new Event('seeked')));
    await click('.t07-finale__play');
    const playThrough = [4, 4.2, 4.9, 5.8, 6.7, 7.6, 8.4, 8.8, 9];
    for (const time of playThrough) await act(async () => {
      media.currentTime = time;
      media.dispatchEvent(new Event('timeupdate'));
    });
    expect(query('.t07-player__lines button[aria-current="true"] time').textContent).toBe('00:08.8');
    expect(flags().FLAG_A2_PROMO_VIDEO_WATCHED).toBe(true);
  });

  it('speaks once after an 800ms road dwell and uses the separate weak-shot hint without rewinding', async () => {
    await render();
    await openVideo();
    await seek(5100);
    await elapsed(799);
    expect(query('.t07-speech').textContent).not.toContain('这条路看着有点眼熟');
    await elapsed(1);
    expect(query('.t07-speech').textContent).toContain('这条路看着有点眼熟');
    await elapsed(4000);
    expect(query('.t07-speech').textContent).toBe('');
    await seek(1000);
    await captureAt(5200);
    await elapsed(1000);
    expect(query('.t07-speech').textContent).toBe('');
    await click('[data-action-id="A2_T07_COMPARE_CAPTURE"]');
    expect(query('.t07-speech').textContent).toContain('看看镜头转弯之后');
    expect(container.querySelector('.t07-compare__keyboard-grid')).toBeNull();
    expect(container.querySelectorAll('.t07-compare button')).toHaveLength(1);
    await click('.t07-compare__back');
    await beginVideo(5200);
    expect(research().capturedAtMsByFrameId.FRAME_A2_T07_002).toBe(5200);
    expect(flags().FLAG_A2_TEMPLE_FRAME_FOUND).not.toBe(true);
  });

  it('shows only the broad timeline interval when the player waits too long', async () => {
    await render();
    await openVideo();
    await elapsed(44999);
    expect(container.querySelector('.t07-player__assist')).toBeNull();
    await elapsed(1);
    const band = query('.t07-player__assist');
    expect(band.style.left).toBe('25%');
    expect(Number.parseFloat(band.style.width)).toBeGreaterThan(50);
    expect(query<HTMLInputElement>('.t07-finale__seek').value).toBe('0');
  });

  it('keeps the photo grid hidden until both original images are loaded', async () => {
    await render();
    await openVideo();
    await captureAt(9400);
    await click('[data-action-id="A2_T07_COMPARE_CAPTURE"]');
    const left = query<HTMLImageElement>('[data-side="video"] .photo-viewport__plane img');
    expect(container.querySelector('.t07-compare__keyboard-grid')).toBeNull();
    await loadImage(left);
    expect(container.querySelector('.t07-compare__keyboard-grid')).toBeNull();
    await click('.t07-compare__text-button');
    expect(query<HTMLFieldSetElement>('.t07-finale__feature-choice').disabled).toBe(true);
    await loadComparison();
    expect(container.querySelectorAll('.t07-compare__keyboard-grid button')).toHaveLength(32);
    expect(query<HTMLFieldSetElement>('.t07-finale__feature-choice').disabled).toBe(false);
  });

  it('marks three wrong clicks without recording a clue and leaves the assist for the timeline', async () => {
    await render();
    await openVideo();
    await captureAt(9300);
    await click('[data-action-id="A2_T07_COMPARE_CAPTURE"]');
    await loadComparison();
    const wrong = '[data-side="video"] .t07-compare__keyboard-grid button:first-child';
    await click(wrong);
    expect(query('.t07-pin--miss')).toBeDefined();
    await elapsed(1020);
    expect(container.querySelector('.t07-pin--miss')).toBeNull();
    await click(wrong);
    await click(wrong);
    expect(flags().FLAG_A2_TEMPLE_FRAME_FOUND).not.toBe(true);
    await click('.t07-compare__back');
    await beginVideo(9300);
    expect(query('.t07-player__assist')).toBeDefined();
  });

  it('supports roving grid focus, keeps one mark provisional and offers the missing photo from the notebook', async () => {
    await render();
    await openVideo();
    await captureAt(9500);
    await click('[data-action-id="A2_T07_COMPARE_CAPTURE"]');
    await loadComparison();
    const first = query('[data-side="video"] .t07-compare__keyboard-grid button[tabindex="0"]');
    await act(async () => first.focus());
    await press(first, 'ArrowRight');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('第 1 行，第 2 列');
    await press(document.activeElement as HTMLElement, 'ArrowDown');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('第 2 行，第 2 列');
    await click('[data-side="video"] button[tabindex="0"]');
    expect(container.querySelectorAll('[data-match-point]')).toHaveLength(1);
    expect(query('[data-side="exterior"]').dataset.next).toBe('true');
    expect(flags().FLAG_A2_TEMPLE_FRAME_FOUND).not.toBe(true);
    await click('[data-side="exterior"] .t07-compare__keyboard-grid button:nth-child(6)');
    expect(readNote('video')).toBe('true');
    expect(flags().FLAG_A2_QIMING_LOCATION_INFERRED).not.toBe(true);
    expect(view()).toBe('archive');
    await click('[data-evidence="photo"] button');
    await loadImage(query('.t07-site__photo img'));
    await click('.t07-finale__photo-confirm');
    expect(flags().FLAG_A2_QIMING_LOCATION_INFERRED).toBe(true);
    expect(readNote('photo')).toBe('true');
  });

  it('offers text matching and enters the existing next-act flow only after both pieces are filed', async () => {
    const next = vi.fn();
    await render(next);
    await loadImage(query('.t07-site__photo img'));
    await click('.t07-finale__photo-confirm');
    await openVideo();
    await captureAt(9100);
    await click('[data-action-id="A2_T07_COMPARE_CAPTURE"]');
    await loadComparison();
    expect(query<HTMLImageElement>('[data-side="exterior"] .photo-viewport__plane img').getAttribute('src')).toContain('first-hike-comparison.webp');
    await click('.t07-compare__text-button');
    await click('[data-feature="mountain-road"]');
    expect(flags().FLAG_A2_TEMPLE_FRAME_FOUND).not.toBe(true);
    await click('[data-feature="square-opening"]');
    expect(research().comparedFrameIds).toEqual(['FRAME_A2_T07_001']);
    expect(query('.t07-notebook__conclusion').textContent).toContain(act2T07.inference.conclusion);
    await click('[data-action-id="A2_T07_CURRENT_TRIP_CONVERSATION"]');
    expect(view()).toBe('trip');
    expect(query('.t07-finale__dialogue').textContent).toContain('小月');
    await click('[data-action-id="A2_T07_CURRENT_PLAN_TRIP"]');
    await elapsed(5000);
    expect(query('.t07-finale__ending').textContent).toContain(act2T07.finale.lines.at(-1));
    await click('.t07-finale__ending-continue');
    await elapsed(1600);
    expect(next).toHaveBeenCalledOnce();
  });
});
