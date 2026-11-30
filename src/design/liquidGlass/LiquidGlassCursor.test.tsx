import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDisplacementMap, deformMatrix, DISP_SCALE, LENS_H, LENS_PAD, LENS_W, MAP_H, MAP_W, LiquidGlassCursor, resolveLiquidGlassMode, stepLens, storyMarkEdgeMaskOpacity, syncStoryMarkStyle } from './LiquidGlassCursor';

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

  it('copies computed story-mark typography, scale, and edge-mask opacity into the lens', () => {
    const source = document.createElement('span');
    source.textContent = '补';
    source.style.cssText = 'font: 600 18px/1.2 cursive; letter-spacing: 2px; color: rgb(241, 229, 189); text-shadow: 0 1px 2px #211c18; opacity: 0.92; white-space: nowrap;';
    document.body.append(source);
    const mirror = document.createElement('span');
    syncStoryMarkStyle(mirror, getComputedStyle(source), 1.5, 1.25, 0.5);

    expect(mirror.style.fontSize).toBe('18px');
    expect(mirror.style.fontFamily).toContain('cursive');
    expect(mirror.style.color).toBe('rgb(241, 229, 189)');
    expect(mirror.style.textShadow).toContain('211c18');
    expect(mirror.style.whiteSpace).toBe('nowrap');
    expect(mirror.style.transform).toBe('translate(-50%, -50%) scale(1.5, 1.25)');
    expect(mirror.style.opacity).toBe('0.46');
    expect(storyMarkEdgeMaskOpacity('linear-gradient(90deg, transparent 0%, #000 3%, #000 97%, transparent 100%)', 1.5, 0, 100)).toBeCloseTo(0.5);
    expect(storyMarkEdgeMaskOpacity('linear-gradient(90deg, transparent 0%, #000 3%, #000 97%, transparent 100%)', 50, 0, 100)).toBe(1);
    expect(storyMarkEdgeMaskOpacity('linear-gradient(90deg, transparent 0%, #000 3%, #000 97%, transparent 100%)', 98.5, 0, 100)).toBeCloseTo(0.5);
    expect(storyMarkEdgeMaskOpacity('none', 1, 0, 100)).toBe(1);
    source.remove();
  });

  it('builds a padded rounded capsule map with neutral center and a narrow refractive bezel', () => {
    expect([LENS_W, LENS_H, LENS_PAD, MAP_W, MAP_H]).toEqual([168, 100, 32, 232, 164]);
    const map = buildDisplacementMap();
    const pixel = (x: number, y: number) => [...map.data.slice((y * MAP_W + x) * 4, (y * MAP_W + x) * 4 + 4)];
    expect(pixel(0, 0)).toEqual([128, 128, 128, 255]);
    expect(pixel(MAP_W / 2, MAP_H / 2)).toEqual([128, 128, 128, 255]);
    expect(pixel(MAP_W / 2, LENS_PAD + 1)[1]).toBeLessThan(128);
    expect(pixel(MAP_W / 2, LENS_PAD + LENS_H / 2)[1]).toBe(128);
    expect(DISP_SCALE).toBeCloseTo(28.11, 1);
  });

  it('keeps the vector deformation continuous through direction changes and settles with spring damping', () => {
    const forward = deformMatrix(0.2, 0);
    const diagonal = deformMatrix(0.2, 0.001);
    expect(forward[0]).toBeGreaterThan(1);
    expect(forward[2]).toBeLessThan(1);
    expect(Math.abs(diagonal[1])).toBeLessThan(0.01);
    const state = { x: 0, y: 0, vx: 0, vy: 0, dx: 0, dy: 0, dvx: 0, dvy: 0 };
    for (let i = 0; i < 36; i += 1) stepLens(state, 120, 0, 1 / 120);
    expect(state.x).toBeGreaterThan(120);
    expect(state.dx).toBeGreaterThan(0);
    for (let i = 0; i < 240; i += 1) stepLens(state, 120, 0, 1 / 120);
    expect(state.x).toBeCloseTo(120, 0);
    expect(Math.abs(state.dx)).toBeLessThan(0.01);
  });

  it('applies the inverse matrix before pointer translation so the sample stays aligned off-origin', () => {
    const [a, b, d] = deformMatrix(0.2, 0.08);
    const determinant = a * d - b * b;
    const invA = d / determinant;
    const invB = -b / determinant;
    const invD = a / determinant;
    const pointer = { x: 740, y: 535 };
    const samplePoint = { x: pointer.x + 31, y: pointer.y - 17 };
    const localX = samplePoint.x - pointer.x;
    const localY = samplePoint.y - pointer.y;
    const unwarped = { x: invA * localX + invB * localY, y: invB * localX + invD * localY };
    const restored = { x: a * unwarped.x + b * unwarped.y, y: b * unwarped.x + d * unwarped.y };
    expect(restored.x).toBeCloseTo(samplePoint.x - pointer.x);
    expect(restored.y).toBeCloseTo(samplePoint.y - pointer.y);
  });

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
        <div className="photo-viewport__image-overlay"><div className="wide-photo-original"><img src="/fixture-original.jpg" alt="" /><span className="wide-photo-original__mark">启明</span></div></div>
        <div className="photo-viewport__controls"><button type="button">缩放</button></div>
        <div className="photo-viewport__marker-layer">
          <div className="photo-viewport__marker-plane">
            <button className="photo-viewport__marker" type="button" onPointerUp={(event) => event.stopPropagation()}>热点</button>
          </div>
        </div>
      </div>,
    ));
    host = container.querySelector<HTMLDivElement>('.photo-host')!;
    const sourceImage = host.querySelector<HTMLImageElement>('.photo-viewport__plane > img')!;
    Object.defineProperties(sourceImage, {
      complete: { configurable: true, value: true },
      naturalWidth: { configurable: true, value: 220 },
      naturalHeight: { configurable: true, value: 160 },
    });
    const overlayImage = host.querySelector<HTMLImageElement>('.photo-viewport__image-overlay img')!;
    Object.defineProperties(overlayImage, {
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
  const pointerAction = async (target: Element, type: 'pointerdown' | 'pointerup', x = 150, y = 90, button = 0) => {
    const event = new Event(type, { bubbles: true });
    Object.assign(event, { pointerType: 'mouse', clientX: x, clientY: y, button, buttons: type === 'pointerdown' ? 1 : 0 });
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
    expect(Number(displacement?.getAttribute('scale'))).toBeCloseTo(DISP_SCALE * 0.94);
    expect(container.querySelector('filter')?.getAttribute('primitiveUnits')).toBe('userSpaceOnUse');

    await pointerMove(host, 150, 90);
    await act(async () => { rafCallbacks.shift()?.(16); });
    expect(lens.dataset.visible).toBe('true');
    const sampledImages = [...container.querySelectorAll<HTMLImageElement>('.liquid-glass-cursor__sample-image')];
    expect(sampledImages[0]?.src).toContain('/fixture-photo.jpg');
    expect(sampledImages[1]?.src).toContain('/fixture-original.jpg');
    expect(container.querySelector('.liquid-glass-cursor__sample-marks')?.textContent).toBe('启明');
    expect(lens.style.getPropertyValue('--glass-x')).toBe('50px');
    expect(lens.style.getPropertyValue('--glass-y')).toBe('50px');
    const sample = container.querySelector<HTMLElement>('.liquid-glass-cursor__sample')!;
    const sampleImage = sample.querySelector<HTMLImageElement>('img')!;
    expect(sample.dataset.sampled).toBe('true');
    expect(sampleImage.style.left).toBe('166px');
    expect(sampleImage.style.top).toBe('122px');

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
    expect(parseFloat(lens.style.getPropertyValue('--glass-xx'))).toBeGreaterThan(1.02);
    expect(parseFloat(lens.style.getPropertyValue('--glass-yy'))).toBeLessThan(0.98);
    expect(lens.style.getPropertyValue('--glass-xy')).not.toBe('0');
    expect(parseFloat(lens.style.getPropertyValue('--glass-inv-xx'))).toBeLessThan(1);
    await act(async () => {
      let timestamp = 288;
      for (let step = 0; step < 80; step += 1) {
        const callback = rafCallbacks.shift();
        if (!callback) break;
        callback(timestamp);
        timestamp += 16;
      }
    });
    expect(parseFloat(lens.style.getPropertyValue('--glass-xx'))).toBeCloseTo(1, 2);
    expect(parseFloat(lens.style.getPropertyValue('--glass-yy'))).toBeCloseTo(1, 2);

    await pointerMove(host.querySelector('.photo-viewport__controls button')!, 240, 120);
    expect(lens.dataset.visible).toBe('false');
    const marker = host.querySelector<HTMLButtonElement>('.photo-viewport__marker')!;
    await pointerAction(marker, 'pointerdown', 160, 100);
    await pointerMove(marker, 230, 120, 1);
    await act(async () => {
      let timestamp = 320;
      for (let step = 0; step < 18; step += 1) {
        const callback = rafCallbacks.shift();
        if (!callback) break;
        callback(timestamp);
        timestamp += 16;
      }
    });
    expect(lens.dataset.visible).toBe('true');
    expect(parseFloat(lens.style.getPropertyValue('--glass-xx'))).toBeGreaterThan(1.02);
    await pointerAction(marker, 'pointerup', 230, 120);
    await pointerMove(host, 230, 120, 0);
    await act(async () => {
      let timestamp = 640;
      for (let step = 0; step < 80; step += 1) {
        const callback = rafCallbacks.shift();
        if (!callback) break;
        callback(timestamp);
        timestamp += 16;
      }
    });
    expect(lens.dataset.visible).toBe('false');
    await pointerMove(host, 260, 140, 1);
    expect(lens.dataset.visible).toBe('false');

    const photo = host.querySelector('.photo-viewport__plane img')!;
    await pointerAction(photo, 'pointerdown', 160, 100);
    await pointerMove(host, 230, 120, 1);
    await act(async () => {
      let timestamp = 400;
      for (let step = 0; step < 18; step += 1) {
        const callback = rafCallbacks.shift();
        if (!callback) break;
        callback(timestamp);
        timestamp += 16;
      }
    });
    expect(lens.dataset.visible).toBe('true');
    expect(parseFloat(lens.style.getPropertyValue('--glass-xx'))).toBeGreaterThan(1.02);
    await pointerAction(window.document.body, 'pointerup', 230, 120);
    await act(async () => {
      let timestamp = 720;
      for (let step = 0; step < 80; step += 1) {
        const callback = rafCallbacks.shift();
        if (!callback) break;
        callback(timestamp);
        timestamp += 16;
      }
    });
    expect(lens.dataset.visible).toBe('false');

    await pointerAction(host.querySelector('.photo-viewport__controls button')!, 'pointerdown', 240, 120);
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
