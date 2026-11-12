import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiquidGlassCursor, resolveLiquidGlassMode } from './LiquidGlassCursor';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('liquid glass pointer lens', () => {
  let container: HTMLDivElement;
  let host: HTMLDivElement;
  let root: Root;
  let rafCallbacks: FrameRequestCallback[];
  const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  const userAgentDescriptor = Object.getOwnPropertyDescriptor(navigator, 'userAgent');
  const canvasContextDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext');
  const canvasBlobDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'toBlob');
  let revokeMapSpy = vi.fn();

  const setEnvironment = ({
    fine = true,
    reducedMotion = false,
    reducedTransparency = false,
    chromium = false,
    svgFilter = false,
    mapAvailable = false,
  }: {
    fine?: boolean;
    reducedMotion?: boolean;
    reducedTransparency?: boolean;
    chromium?: boolean;
    svgFilter?: boolean;
    mapAvailable?: boolean;
  } = {}) => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({
        media: query,
        matches: query.includes('pointer: fine') ? fine
          : query.includes('prefers-reduced-motion') ? reducedMotion
            : query.includes('prefers-reduced-transparency') && reducedTransparency,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    });
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: chromium ? 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36' : 'Mozilla/5.0 Safari/605.1.15' });
    vi.stubGlobal('CSS', { supports: vi.fn((_property: string, value: string) => svgFilter && value.includes('url(#')) });
    if (mapAvailable) {
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: vi.fn(() => ({
          createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
          putImageData: vi.fn(),
        })),
      });
      Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
        configurable: true,
        value: (callback: BlobCallback) => callback(new Blob(['radial map'], { type: 'image/png' })),
      });
      revokeMapSpy = vi.fn();
      vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:radial-displacement-map'), revokeObjectURL: revokeMapSpy });
    } else {
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, value: vi.fn(() => null) });
      Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', { configurable: true, value: undefined });
    }
  };

  const render = async (resourceKey = 'scene-one', enabled = true) => {
    const hostRef = createRef<HTMLDivElement>();
    await act(async () => root.render(
      <div ref={hostRef} className="photo-host">
        <LiquidGlassCursor hostRef={hostRef} resourceKey={resourceKey} enabled={enabled} />
        <div className="photo-viewport__plane"><img src="/fixture-photo.jpg" alt="" /></div>
        <div className="photo-viewport__controls"><button type="button">缩放</button></div>
        <button className="photo-viewport__marker" type="button">热点</button>
      </div>,
    ));
    host = container.querySelector<HTMLDivElement>('.photo-host')!;
    const sourceImage = host.querySelector<HTMLImageElement>('.photo-viewport__plane > img')!;
    Object.defineProperties(sourceImage, {
      complete: { configurable: true, value: true },
      naturalWidth: { configurable: true, value: 220 },
      naturalHeight: { configurable: true, value: 160 },
    });
  };

  const pointerMove = async (target: Element, x = 150, y = 90, buttons = 0) => {
    const event = new Event('pointermove', { bubbles: true });
    Object.assign(event, { pointerType: 'mouse', clientX: x, clientY: y, buttons });
    await act(async () => target.dispatchEvent(event));
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    rafCallbacks = [];
    vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => {
      rafCallbacks.push(callback);
      return rafCallbacks.length;
    }));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.tagName === 'IMG') return { left: 150, top: 80, right: 370, bottom: 240, width: 220, height: 160 } as DOMRect;
      if (!this.classList.contains('photo-host')) return { width: 0, height: 0 } as DOMRect;
      return { left: 100, top: 40, right: 500, bottom: 340, width: 400, height: 300 } as DOMRect;
    });
    setEnvironment();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    if (matchMediaDescriptor) Object.defineProperty(window, 'matchMedia', matchMediaDescriptor);
    else Reflect.deleteProperty(window, 'matchMedia');
    if (userAgentDescriptor) Object.defineProperty(navigator, 'userAgent', userAgentDescriptor);
    if (canvasContextDescriptor) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', canvasContextDescriptor);
    else Reflect.deleteProperty(HTMLCanvasElement.prototype, 'getContext');
    if (canvasBlobDescriptor) Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', canvasBlobDescriptor);
    else Reflect.deleteProperty(HTMLCanvasElement.prototype, 'toBlob');
  });

  it('resolves Chromium refraction, browser fallback, coarse-pointer, and accessibility preferences', () => {
    const base = { finePointer: true, reducedMotion: false, reducedTransparency: false, radialMapAvailable: true };
    expect(resolveLiquidGlassMode({ ...base, chromium: true, svgBackdropFilter: true })).toBe('refract');
    expect(resolveLiquidGlassMode({ ...base, chromium: false, svgBackdropFilter: false })).toBe('frost');
    expect(resolveLiquidGlassMode({ ...base, radialMapAvailable: false, chromium: true, svgBackdropFilter: true })).toBe('frost');
    expect(resolveLiquidGlassMode({ ...base, reducedTransparency: true, chromium: true, svgBackdropFilter: true })).toBe('disabled');
    expect(resolveLiquidGlassMode({ ...base, reducedMotion: true, chromium: true, svgBackdropFilter: true })).toBe('disabled');
    expect(resolveLiquidGlassMode({ ...base, finePointer: false, chromium: true, svgBackdropFilter: true })).toBe('disabled');
  });

  it('follows a fine pointer with a local refraction lens and clears it on exit or controls', async () => {
    setEnvironment({ chromium: true, svgFilter: true, mapAvailable: true });
    await render();
    const lens = container.querySelector<HTMLDivElement>('.liquid-glass-cursor')!;
    await vi.waitFor(() => expect(lens.dataset.mode).toBe('refract'));
    expect(lens.dataset.mode).toBe('refract');
    const displacement = container.querySelector('feDisplacementMap');
    expect(displacement?.getAttribute('scale')).toBe('64');
    expect(container.querySelector('filter')?.getAttribute('primitiveUnits')).toBe('userSpaceOnUse');

    await pointerMove(host, 150, 90);
    await act(async () => { rafCallbacks.shift()?.(16); });
    expect(lens.dataset.visible).toBe('true');
    expect(lens.style.getPropertyValue('--glass-x')).toBe('50px');
    expect(lens.style.getPropertyValue('--glass-y')).toBe('50px');
    const sample = container.querySelector<HTMLElement>('.liquid-glass-cursor__sample')!;
    const sampleImage = sample.querySelector<HTMLImageElement>('img')!;
    expect(sample.dataset.sampled).toBe('true');
    expect(sampleImage.style.left).toBe('64px');
    expect(sampleImage.style.top).toBe('54px');

    await pointerMove(host, 240, 120);
    await act(async () => {
      let timestamp = 32;
      for (let step = 0; step < 16; step += 1) {
        const callback = rafCallbacks.shift();
        if (!callback) break;
        callback(timestamp);
        timestamp += 16;
      }
    });
    expect(parseFloat(lens.style.getPropertyValue('--glass-scale-x'))).toBeGreaterThan(1.05);
    expect(parseFloat(lens.style.getPropertyValue('--glass-scale-y'))).toBeLessThan(0.98);
    expect(lens.style.getPropertyValue('--glass-angle')).not.toBe('0deg');
    expect(parseFloat(lens.style.getPropertyValue('--glass-inverse-scale-x'))).toBeLessThan(1);
    await act(async () => {
      let timestamp = 288;
      for (let step = 0; step < 80; step += 1) {
        const callback = rafCallbacks.shift();
        if (!callback) break;
        callback(timestamp);
        timestamp += 16;
      }
    });
    expect(parseFloat(lens.style.getPropertyValue('--glass-scale-x'))).toBeCloseTo(1, 2);
    expect(parseFloat(lens.style.getPropertyValue('--glass-scale-y'))).toBeCloseTo(1, 2);
    expect(Math.abs(parseFloat(lens.style.getPropertyValue('--glass-angle')))).toBeLessThan(1);

    await pointerMove(host.querySelector('.photo-viewport__controls button')!, 240, 120);
    expect(lens.dataset.visible).toBe('false');
    await pointerMove(host.querySelector('.photo-viewport__marker')!, 150, 90);
    await act(async () => { rafCallbacks.shift()?.(32); });
    expect(lens.dataset.visible).toBe('true');
    await pointerMove(host, 260, 140, 1);
    expect(lens.dataset.visible).toBe('false');

    await act(async () => host.dispatchEvent(new Event('pointerleave')));
    expect(lens.dataset.visible).toBe('false');
  });

  it('uses a no-filter glass fallback in unsupported browsers and disables itself for reduced transparency', async () => {
    setEnvironment({ chromium: false, svgFilter: false });
    await render();
    const lens = container.querySelector<HTMLDivElement>('.liquid-glass-cursor')!;
    expect(lens.dataset.mode).toBe('frost');
    expect(container.querySelector('feDisplacementMap')).toBeNull();
    expect(container.querySelector('canvas')).toBeNull();

    setEnvironment({ chromium: true, svgFilter: true, mapAvailable: false });
    await render('scene-map-fallback');
    expect(container.querySelector('.liquid-glass-cursor')?.getAttribute('data-mode')).toBe('frost');
    expect(container.querySelector('feDisplacementMap')).toBeNull();

    setEnvironment({ reducedTransparency: true, chromium: true, svgFilter: true, mapAvailable: true });
    await render('scene-two');
    expect(container.querySelector('.liquid-glass-cursor')?.getAttribute('data-mode')).toBe('disabled');
    expect(container.querySelector('feDisplacementMap')).toBeNull();
  });

  it('stays hidden for coarse pointers and reduced motion, and rebinds cleanly for a new image', async () => {
    setEnvironment({ fine: false });
    await render();
    const lens = container.querySelector<HTMLDivElement>('.liquid-glass-cursor')!;
    expect(lens.dataset.mode).toBe('disabled');
    await pointerMove(host, 150, 90);
    expect(lens.dataset.visible).toBe('false');

    setEnvironment({ reducedMotion: true });
    await render('scene-two');
    expect(container.querySelector('.liquid-glass-cursor')?.getAttribute('data-mode')).toBe('disabled');

    setEnvironment({ chromium: true, svgFilter: true, mapAvailable: true });
    await render('scene-three');
    const reboundLens = container.querySelector<HTMLDivElement>('.liquid-glass-cursor')!;
    await vi.waitFor(() => expect(reboundLens.dataset.mode).toBe('refract'));
    await pointerMove(host, 170, 100);
    await act(async () => { rafCallbacks.shift()?.(32); });
    expect(reboundLens.dataset.visible).toBe('true');
    await render('scene-four', false);
    expect(container.querySelector('.liquid-glass-cursor')).toBeNull();
    expect(revokeMapSpy).toHaveBeenCalledWith('blob:radial-displacement-map');
  });
});
