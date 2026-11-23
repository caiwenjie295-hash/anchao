import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import './liquidGlassCursor.css';

export const LENS_W = 168;
export const LENS_H = 100;
export const LENS_PAD = 32;
export const MAP_W = LENS_W + LENS_PAD * 2;
export const MAP_H = LENS_H + LENS_PAD * 2;
export const LENS_RADIUS = MAP_W / 2;
const SDF_RADIUS = 46;
const BEZEL = 20;
const MAX_SHIFT = 14;
export const DISP_SCALE = MAX_SHIFT * 255 / 127;
const HOTSPOT_TINT_RANGE = 230;

export interface LensMotionState { x: number; y: number; vx: number; vy: number; dx: number; dy: number; dvx: number; dvy: number }

export function deformMatrix(dx: number, dy: number): [number, number, number] {
  const magnitude = Math.hypot(dx, dy);
  if (magnitude < 1e-4) return [1, 0, 1];
  const ux = dx / magnitude;
  const uy = dy / magnitude;
  const along = 1 + magnitude;
  const across = 1 - magnitude * 0.55;
  return [along * ux * ux + across * uy * uy, (along - across) * ux * uy, along * uy * uy + across * ux * ux];
}

export function stepLens(s: LensMotionState, tx: number, ty: number, dt: number) {
  s.vx += ((tx - s.x) * 230 - s.vx * 20) * dt;
  s.vy += ((ty - s.y) * 230 - s.vy * 20) * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  const magnitude = Math.hypot(s.vx * 0.00032, s.vy * 0.00032);
  const scale = magnitude > 0.26 ? 0.26 / magnitude : 1;
  const gx = s.vx * 0.00032 * scale;
  const gy = s.vy * 0.00032 * scale;
  s.dvx += ((gx - s.dx) * 260 - s.dvx * 16) * dt;
  s.dvy += ((gy - s.dy) * 260 - s.dvy * 16) * dt;
  s.dx += s.dvx * dt;
  s.dy += s.dvy * dt;
}

export function buildDisplacementMap(): ImageData {
  const image = { width: MAP_W, height: MAP_H, colorSpace: 'srgb', data: new Uint8ClampedArray(MAP_W * MAP_H * 4) } as ImageData;
  const sdf = (x: number, y: number) => {
    const qx = Math.abs(x - MAP_W / 2) - (LENS_W / 2 - SDF_RADIUS);
    const qy = Math.abs(y - MAP_H / 2) - (LENS_H / 2 - SDF_RADIUS);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - SDF_RADIUS;
  };
  for (let y = 0; y < MAP_H; y += 1) for (let x = 0; x < MAP_W; x += 1) {
    const px = x + 0.5, py = y + 0.5, distance = -sdf(px, py);
    let ox = 0, oy = 0;
    if (distance > 0 && distance < BEZEL) {
      const nx = sdf(px + 0.75, py) - sdf(px - 0.75, py);
      const ny = sdf(px, py + 0.75) - sdf(px, py - 0.75);
      const length = Math.hypot(nx, ny) || 1;
      const strength = ((1 - distance / BEZEL) ** 2.4) / length;
      ox = nx * strength;
      oy = ny * strength;
    }
    const i = (y * MAP_W + x) * 4;
    image.data[i] = Math.round(128 + ox * 127);
    image.data[i + 1] = Math.round(128 + oy * 127);
    image.data[i + 2] = 128;
    image.data[i + 3] = 255;
  }
  return image;
}

export function storyMarkEdgeMaskOpacity(maskImage: string, x: number, imageLeft: number, imageWidth: number): number {
  if (maskImage === 'none' || imageWidth <= 0 || !/linear-gradient\(\s*90deg/i.test(maskImage) || !/transparent/i.test(maskImage)) return 1;
  const stops = [...maskImage.matchAll(/([\d.]+)%/g)].map((match) => Number(match[1]) / 100);
  if (stops.length < 4) return 1;
  const fadeInEnd = stops[1];
  const fadeOutStart = stops[stops.length - 2];
  const point = (x - imageLeft) / imageWidth;
  if (point <= 0 || point >= 1) return 0;
  return Math.max(0, Math.min(1, point / fadeInEnd, (1 - point) / (1 - fadeOutStart)));
}

export function syncStoryMarkStyle(mirror: HTMLSpanElement, computed: CSSStyleDeclaration, scaleX: number, scaleY: number, maskOpacity = 1) {
  mirror.style.fontFamily = computed.fontFamily;
  mirror.style.fontSize = computed.fontSize;
  mirror.style.fontWeight = computed.fontWeight;
  mirror.style.fontStyle = computed.fontStyle;
  mirror.style.fontStretch = computed.fontStretch;
  mirror.style.lineHeight = computed.lineHeight;
  mirror.style.letterSpacing = computed.letterSpacing;
  mirror.style.wordSpacing = computed.wordSpacing;
  mirror.style.color = computed.color;
  mirror.style.textShadow = computed.textShadow;
  mirror.style.textDecoration = computed.textDecoration;
  mirror.style.textTransform = computed.textTransform;
  mirror.style.whiteSpace = computed.whiteSpace;
  mirror.style.fontKerning = computed.fontKerning;
  mirror.style.fontFeatureSettings = computed.fontFeatureSettings;
  mirror.style.fontVariant = computed.fontVariant;
  mirror.style.webkitTextStroke = computed.webkitTextStroke;
  mirror.style.opacity = String(Number(computed.opacity || 1) * maskOpacity);
  mirror.style.position = 'absolute';
  mirror.style.transform = `translate(-50%, -50%) scale(${scaleX}, ${scaleY})`;
  mirror.style.transformOrigin = 'center';
  mirror.style.zIndex = '1';
  mirror.style.pointerEvents = 'none';
}

export interface HotspotTintBounds { left: number; right: number; top: number; bottom: number }

export function hotspotTintProximity(x: number, y: number, targets: HotspotTintBounds[], range = HOTSPOT_TINT_RANGE): number {
  if (!targets.length || range <= 0) return 0;
  const distance = targets.reduce((nearest, target) => {
    const dx = Math.max(target.left - x, 0, x - target.right);
    const dy = Math.max(target.top - y, 0, y - target.bottom);
    return Math.min(nearest, Math.hypot(dx, dy));
  }, Number.POSITIVE_INFINITY);
  return Math.max(0, Math.min(1, 1 - distance / range));
}

export type LiquidGlassMode = 'disabled' | 'refract' | 'frost';

export function resolveLiquidGlassMode(options: {
  finePointer: boolean;
  reducedMotion: boolean;
  reducedTransparency: boolean;
  chromium: boolean;
  svgBackdropFilter: boolean;
  radialMapAvailable: boolean;
}): LiquidGlassMode {
  if (!options.finePointer || options.reducedMotion || options.reducedTransparency) return 'disabled';
  return options.chromium && options.svgBackdropFilter && options.radialMapAvailable ? 'refract' : 'frost';
}

async function createDisplacementMapUrl(): Promise<string | null> {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof URL.revokeObjectURL !== 'function') return null;
  const canvas = document.createElement('canvas');
  canvas.width = MAP_W;
  canvas.height = MAP_H;
  let context: CanvasRenderingContext2D | null = null;
  try {
    context = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!context || typeof canvas.toBlob !== 'function') return null;

  const image = context.createImageData(MAP_W, MAP_H);
  image.data.set(buildDisplacementMap().data);
  context.putImageData(image, 0, 0);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      try { resolve(URL.createObjectURL(blob)); }
      catch { resolve(null); }
    }, 'image/png');
  });
}

function readMode(): LiquidGlassMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'disabled';
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reducedTransparency = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  const chromium = /(?:Chrome|Chromium|CriOS|Edg)\//.test(navigator.userAgent);
  let svgDisplacementFilter = false;
  try {
    svgDisplacementFilter = typeof CSS !== 'undefined'
      && CSS.supports('filter', 'url(#liquid-glass-displacement)');
  } catch {
    svgDisplacementFilter = false;
  }
  const radialMapAvailable = typeof document !== 'undefined'
    && typeof HTMLCanvasElement !== 'undefined'
    && typeof HTMLCanvasElement.prototype.toBlob === 'function'
    && typeof URL.createObjectURL === 'function'
    && typeof URL.revokeObjectURL === 'function';
  return resolveLiquidGlassMode({ finePointer, reducedMotion, reducedTransparency, chromium, svgBackdropFilter: svgDisplacementFilter, radialMapAvailable });
}

function setVisible(lens: HTMLDivElement | null, visible: boolean) {
  lens?.setAttribute('data-visible', visible ? 'true' : 'false');
}

/** Aceternity liquid-glass reference, adapted to a small pointer-following photo lens. */
export function LiquidGlassCursor({
  hostRef,
  resourceKey,
  enabled = true,
  hotspotTint = false,
}: {
  hostRef: RefObject<HTMLElement | null>;
  resourceKey: string;
  enabled?: boolean;
  hotspotTint?: boolean;
}) {
  const lensRef = useRef<HTMLDivElement>(null);
  const sampleImageRef = useRef<HTMLImageElement>(null);
  const modeRef = useRef<LiquidGlassMode>('disabled');
  const [mode, setMode] = useState<LiquidGlassMode>('disabled');
  const [filterMapUrl, setFilterMapUrl] = useState<string | null>(null);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const filterId = `liquid-glass-${id || 'cursor'}`;

  useEffect(() => {
    const host = hostRef.current;
    const lens = lensRef.current;
    if (!host || !lens || !enabled || typeof window.matchMedia !== 'function') {
      setVisible(lens, false);
      setMode('disabled');
      return;
    }

    let frame = 0;
    let alive = true;
    let mapRequest = 0;
    let mapPending = false;
    let activeMapUrl: string | null = null;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let springVelocityX = 0;
    let springVelocityY = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let lastFrameAt = 0;
    const motion: LensMotionState = { x: 0, y: 0, vx: 0, vy: 0, dx: 0, dy: 0, dvx: 0, dvy: 0 };
    const sourceImageRef = host.querySelector<HTMLImageElement>('.photo-viewport__plane > img, img.scene-background');
    const overlayImageRef = host.querySelector<HTMLImageElement>('.photo-viewport__image-overlay img');
    let cachedMarks: HTMLElement[] = [];
    let markStyles: CSSStyleDeclaration[] = [];
    let markCenters: Array<{ x: number; y: number }> = [];
    let overlayMaskStyle: CSSStyleDeclaration | null = null;
    let hotspotBounds: HotspotTintBounds[] = [];
    let cachedHostRect = host.getBoundingClientRect();
    const sampleGeometry = new Map<HTMLImageElement, { left: number; top: number; width: number; height: number; style: CSSStyleDeclaration }>();
    const markLayer = lens.querySelector<HTMLElement>('.liquid-glass-cursor__sample-marks');
    const sampleStyleCache = new WeakMap<HTMLImageElement, CSSStyleDeclaration>();
    if (sourceImageRef) sampleStyleCache.set(sourceImageRef, getComputedStyle(sourceImageRef));
    if (overlayImageRef) sampleStyleCache.set(overlayImageRef, getComputedStyle(overlayImageRef));
    const refreshGeometryCache = () => {
      cachedMarks = [...host.querySelectorAll<HTMLElement>('.photo-viewport__image-overlay .wide-photo-original__mark')];
      markStyles = cachedMarks.map((mark) => getComputedStyle(mark));
      const overlay = host.querySelector<HTMLImageElement>('.photo-viewport__image-overlay img');
      overlayMaskStyle = overlay ? getComputedStyle(overlay) : null;
      cachedHostRect = host.getBoundingClientRect();
      for (const source of [sourceImageRef, overlayImageRef]) if (source?.complete && source.naturalWidth > 0) {
        const bounds = source.getBoundingClientRect();
        const style = sampleStyleCache.get(source);
        if (style) sampleGeometry.set(source, { left: bounds.left - cachedHostRect.left + MAP_W / 2, top: bounds.top - cachedHostRect.top + MAP_H / 2, width: bounds.width, height: bounds.height, style });
      }
      const overlayRect = overlay?.getBoundingClientRect();
      if (markLayer) {
        markLayer.replaceChildren(...cachedMarks.map((mark, index) => {
          const bounds = mark.getBoundingClientRect();
          const maskOpacity = overlayRect && overlayMaskStyle
            ? storyMarkEdgeMaskOpacity(overlayMaskStyle.maskImage || overlayMaskStyle.webkitMaskImage, bounds.left + bounds.width / 2, overlayRect.left, overlayRect.width)
            : 1;
          const mirror = document.createElement('span');
          mirror.textContent = mark.textContent;
          mirror.setAttribute('aria-hidden', 'true');
          syncStoryMarkStyle(mirror, markStyles[index], mark.offsetWidth > 0 ? bounds.width / mark.offsetWidth : 1, mark.offsetHeight > 0 ? bounds.height / mark.offsetHeight : 1, maskOpacity);
          return mirror;
        }));
      }
      markCenters = cachedMarks.map((mark) => {
        const bounds = mark.getBoundingClientRect();
        return { x: bounds.left + bounds.width / 2 - cachedHostRect.left, y: bounds.top + bounds.height / 2 - cachedHostRect.top };
      });
      hotspotBounds = hotspotTint ? [...host.querySelectorAll<HTMLElement>('.photo-viewport__marker:not(:disabled)')].map((marker) => {
        const bounds = marker.getBoundingClientRect();
        return { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom };
      }) : [];
    };
    let hasTarget = false;
    let dragEligible = false;
    let hideWhenSettled = false;
    const syncSampleImage = (sample: HTMLImageElement | null, source: HTMLImageElement | null) => {
      if (!sample || !source || !source.complete || source.naturalWidth <= 0) {
        sample?.setAttribute('data-ready', 'false');
        return;
      }
      const geometry = sampleGeometry.get(source);
      if (!geometry) return;
      const sourceUrl = source.currentSrc || source.src;
      if (sourceUrl && sample.src !== sourceUrl) sample.src = sourceUrl;
      sample.style.width = `${geometry.width}px`;
      sample.style.height = `${geometry.height}px`;
      sample.style.left = `${geometry.left}px`;
      sample.style.top = `${geometry.top}px`;
      sample.style.objectFit = geometry.style.objectFit;
      sample.style.objectPosition = geometry.style.objectPosition;
      sample.style.maskImage = geometry.style.maskImage;
      sample.style.webkitMaskImage = geometry.style.webkitMaskImage;
      sample.setAttribute('data-ready', 'true');
    };
    refreshGeometryCache();
    syncSampleImage(sampleImageRef.current, sourceImageRef);
    syncSampleImage(sampleImageRef.current?.nextElementSibling as HTMLImageElement | null, overlayImageRef);
    const media = [
      window.matchMedia('(hover: hover) and (pointer: fine)'),
      window.matchMedia('(prefers-reduced-motion: reduce)'),
      window.matchMedia('(prefers-reduced-transparency: reduce)'),
    ];
    const updateMode = () => {
      const next = readMode();
      if (next === 'refract') {
        if (activeMapUrl) {
          modeRef.current = 'refract';
          setMode('refract');
          return;
        }
        modeRef.current = 'frost';
        setMode('frost');
        if (mapPending) return;
        mapPending = true;
        const request = ++mapRequest;
        void createDisplacementMapUrl().then((url) => {
          if (!alive || request !== mapRequest) {
            if (url) URL.revokeObjectURL(url);
            return;
          }
          mapPending = false;
          if (!url) {
            modeRef.current = 'frost';
            setMode('frost');
            return;
          }
          activeMapUrl = url;
          setFilterMapUrl(url);
          modeRef.current = 'refract';
          setMode('refract');
        }).catch(() => {
          if (!alive || request !== mapRequest) return;
          mapPending = false;
          modeRef.current = 'frost';
          setMode('frost');
        });
        return;
      }
      mapRequest += 1;
      mapPending = false;
      if (activeMapUrl) URL.revokeObjectURL(activeMapUrl);
      activeMapUrl = null;
      setFilterMapUrl(null);
      modeRef.current = next;
      setMode(next);
      if (next === 'disabled') {
        hasTarget = false;
        setVisible(lens, false);
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    const clear = () => {
      dragEligible = false;
      hideWhenSettled = false;
      hasTarget = false;
      lastFrameAt = 0;
      springVelocityX = 0;
      springVelocityY = 0;
      motion.vx = motion.vy = motion.dx = motion.dy = motion.dvx = motion.dvy = 0;
      setVisible(lens, false);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    const animate = (timestamp: number) => {
      frame = 0;
      if (!hasTarget || modeRef.current === 'disabled') return;
      const elapsed = lastFrameAt ? Math.max(1 / 240, (timestamp - lastFrameAt) / 1000) : 1 / 60;
      const steps = Math.max(1, Math.ceil(elapsed / (1 / 120)));
      const dt = elapsed / steps;
      lastFrameAt = timestamp;
      const state = { ...motion, x: currentX, y: currentY, vx: springVelocityX, vy: springVelocityY };
      for (let index = 0; index < steps; index += 1) stepLens(state, targetX, targetY, dt);
      currentX = state.x; currentY = state.y;
      springVelocityX = state.vx; springVelocityY = state.vy;
      motion.dx = state.dx; motion.dy = state.dy; motion.dvx = state.dvx; motion.dvy = state.dvy;

      const relativeX = currentX - cachedHostRect.left;
      const relativeY = currentY - cachedHostRect.top;
      const sampleContent = sampleImageRef.current?.parentElement;
      const sample = sampleContent?.parentElement;
      const backgroundSample = sampleImageRef.current;
      sampleContent?.style.setProperty('--glass-sample-x', `${-relativeX}px`);
      sampleContent?.style.setProperty('--glass-sample-y', `${-relativeY}px`);
      sample?.setAttribute('data-sampled', backgroundSample?.dataset.ready === 'true' ? 'true' : 'false');
      cachedMarks.forEach((_mark, index) => {
        const mirror = markLayer?.children[index] as HTMLSpanElement | undefined;
        if (!mirror) return;
        mirror.style.left = `${markCenters[index].x - relativeX + MAP_W / 2}px`;
        mirror.style.top = `${markCenters[index].y - relativeY + MAP_H / 2}px`;
      });
      lens.style.setProperty('--glass-x', `${relativeX}px`);
      lens.style.setProperty('--glass-y', `${relativeY}px`);
      const [xx, xy, yy] = deformMatrix(motion.dx, motion.dy);
      const determinant = xx * yy - xy * xy;
      lens.style.setProperty('--glass-xx', `${xx}`);
      lens.style.setProperty('--glass-xy', `${xy}`);
      lens.style.setProperty('--glass-yy', `${yy}`);
      lens.style.setProperty('--glass-inv-xx', `${yy / determinant}`);
      lens.style.setProperty('--glass-inv-xy', `${-xy / determinant}`);
      lens.style.setProperty('--glass-inv-yy', `${xx / determinant}`);
      const hotspotTargets = hotspotBounds;
      lens.style.setProperty('--glass-hotspot-proximity', `${hotspotTintProximity(currentX, currentY, hotspotTargets)}`);
      setVisible(lens, true);
      const positionSettled = Math.hypot(targetX - currentX, targetY - currentY) < 0.1
        && Math.hypot(springVelocityX, springVelocityY) < 1;
      const shapeSettled = Math.hypot(motion.dx, motion.dy) < 0.001 && Math.hypot(motion.dvx, motion.dvy) < 0.008;
      if (!positionSettled || !shapeSettled) frame = requestAnimationFrame(animate);
      else if (hideWhenSettled && !dragEligible) {
        hasTarget = false;
        hideWhenSettled = false;
        setVisible(lens, false);
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      if (sourceImageRef?.complete && sourceImageRef.naturalWidth > 0 && sampleImageRef.current?.dataset.ready !== 'true') refreshAndSyncGeometry();
      if (modeRef.current === 'disabled' || (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen')) {
        clear();
        return;
      }
      if ((event.buttons !== 0 && !dragEligible) || host.dataset.glassKeyboardActive === 'true') {
        clear();
        return;
      }
      const target = event.target;
      if (target instanceof Element && target.closest('button:not(.photo-viewport__marker):not(.scene-hotspot), summary, a, input, select, textarea, [role="button"], [data-photo-control], .photo-viewport__overlay, .photo-viewport__controls')) {
        clear();
        return;
      }
      const nextX = event.clientX;
      const nextY = event.clientY;
      if (event.buttons === 0 && hideWhenSettled && Math.hypot(nextX - lastPointerX, nextY - lastPointerY) > 1) hideWhenSettled = false;
      lastPointerX = nextX;
      lastPointerY = nextY;
      targetX = nextX;
      targetY = nextY;
      if (!hasTarget) {
        currentX = targetX;
        currentY = targetY;
        lastPointerX = nextX;
        lastPointerY = nextY;
        springVelocityX = 0;
        springVelocityY = 0;
        motion.dx = motion.dy = motion.dvx = motion.dvy = 0;
        lastFrameAt = 0;
        hasTarget = true;
      }
      if (!frame) frame = requestAnimationFrame(animate);
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.matches(':focus-visible')) {
        host.dataset.glassKeyboardActive = 'true';
        clear();
      } else if (!dragEligible) clear();
    };
    const onFocusOut = () => {
      queueMicrotask(() => {
        if (!host.contains(document.activeElement) || !(document.activeElement instanceof HTMLElement && document.activeElement.matches(':focus-visible'))) {
          delete host.dataset.glassKeyboardActive;
        }
      });
    };
    const onPointerDown = (event: PointerEvent) => {
      delete host.dataset.glassKeyboardActive;
      const target = event.target;
      const photoSurface = target instanceof Element && target.closest('.photo-viewport__plane, .scene-image-frame, .photo-viewport__marker-layer');
      const blockedTarget = target instanceof Element && target.closest('button:not(.photo-viewport__marker), summary, a, input, select, textarea, [role="button"], [data-photo-control], .photo-viewport__overlay, .photo-viewport__controls, .scene-hotspot');
      if (event.button === 0 && photoSurface && !blockedTarget) {
        dragEligible = true;
        const rect = host.getBoundingClientRect();
        targetX = currentX = event.clientX;
        targetY = currentY = event.clientY;
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;
        springVelocityX = 0;
        springVelocityY = 0;
        motion.dx = motion.dy = motion.dvx = motion.dvy = 0;
        lastFrameAt = 0;
        hasTarget = true;
        lens.style.setProperty('--glass-x', `${event.clientX - rect.left}px`);
        lens.style.setProperty('--glass-y', `${event.clientY - rect.top}px`);
        setVisible(lens, true);
        return;
      }
      clear();
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!dragEligible) return;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      dragEligible = false;
      hideWhenSettled = true;
      motion.vx = motion.vy = 0;
      if (!frame && hasTarget) frame = requestAnimationFrame(animate);
    };
    const onPointerLeave = () => { if (!dragEligible) clear(); };
    const onBlur = () => clear();
    const refreshAndSyncGeometry = () => { refreshGeometryCache(); syncSampleImage(sampleImageRef.current, sourceImageRef); syncSampleImage(sampleImageRef.current?.nextElementSibling as HTMLImageElement | null, overlayImageRef); };
    const onViewportChange = () => { clear(); refreshAndSyncGeometry(); };
    const geometryObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver((records) => {
      if (records.some(({ target }) => target instanceof Element && target.closest('.photo-viewport__plane, .photo-viewport__marker-layer, .photo-viewport__image-overlay'))) refreshAndSyncGeometry();
    });
    geometryObserver?.observe(host, { subtree: true, attributes: true, attributeFilter: ['style', 'class', 'disabled', 'src'] });
    const imageLoad = () => { if (sourceImageRef) sampleStyleCache.set(sourceImageRef, getComputedStyle(sourceImageRef)); if (overlayImageRef) sampleStyleCache.set(overlayImageRef, getComputedStyle(overlayImageRef)); refreshAndSyncGeometry(); };
    sourceImageRef?.addEventListener('load', imageLoad);
    overlayImageRef?.addEventListener('load', imageLoad);

    updateMode();
    host.addEventListener('pointermove', onPointerMove);
    host.addEventListener('pointerleave', onPointerLeave);
    host.addEventListener('pointercancel', clear);
    host.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', clear);
    host.addEventListener('focusin', onFocusIn);
    host.addEventListener('focusout', onFocusOut);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    media.forEach((query) => query.addEventListener?.('change', updateMode));

    return () => {
      alive = false;
      mapRequest += 1;
      if (activeMapUrl) URL.revokeObjectURL(activeMapUrl);
      activeMapUrl = null;
      clear();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      host.removeEventListener('pointercancel', clear);
      host.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', clear);
      host.removeEventListener('focusin', onFocusIn);
      host.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      media.forEach((query) => query.removeEventListener?.('change', updateMode));
      geometryObserver?.disconnect();
      sourceImageRef?.removeEventListener('load', imageLoad);
      overlayImageRef?.removeEventListener('load', imageLoad);
      delete host.dataset.glassKeyboardActive;
    };
  }, [enabled, hostRef, resourceKey, hotspotTint]);

  if (!enabled) return null;
  return <>
    {mode === 'refract' && filterMapUrl && <svg className="liquid-glass-cursor__filters" aria-hidden="true" focusable="false">
      <filter id={filterId} x="0" y="0" width={MAP_W} height={MAP_H} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feImage href={filterMapUrl} x="0" y="0" width={MAP_W} height={MAP_H} preserveAspectRatio="none" result="vector-map" />
        <feDisplacementMap in="SourceGraphic" in2="vector-map" scale={DISP_SCALE * 0.94} xChannelSelector="R" yChannelSelector="G" result="red-shift" />
        <feColorMatrix in="red-shift" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="red" />
        <feDisplacementMap in="SourceGraphic" in2="vector-map" scale={DISP_SCALE} xChannelSelector="R" yChannelSelector="G" result="green-shift" />
        <feColorMatrix in="green-shift" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="green" />
        <feDisplacementMap in="SourceGraphic" in2="vector-map" scale={DISP_SCALE * 1.08} xChannelSelector="R" yChannelSelector="G" result="blue-shift" />
        <feColorMatrix in="blue-shift" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="blue" />
        <feBlend in="red" in2="green" mode="screen" result="rg" />
        <feBlend in="rg" in2="blue" mode="screen" />
      </filter>
    </svg>}
    <div
      ref={lensRef}
      className="liquid-glass-cursor"
      data-visible="false"
      data-mode={mode}
      aria-hidden="true"
    >
      <span className="liquid-glass-cursor__shape">
        <span
          className="liquid-glass-cursor__sample"
          data-sampled="false"
          style={mode === 'refract' && filterMapUrl ? { filter: `url(#${filterId}) saturate(1.2) brightness(1.035)` } : undefined}
      ><span className="liquid-glass-cursor__sample-content"><img ref={sampleImageRef} className="liquid-glass-cursor__sample-image" alt="" aria-hidden="true" draggable="false" /><img className="liquid-glass-cursor__sample-image liquid-glass-cursor__sample-overlay-image" alt="" aria-hidden="true" draggable="false" /><span className="liquid-glass-cursor__sample-marks" aria-hidden="true" /></span></span>
        <span className="liquid-glass-cursor__rim" />
        <span className="liquid-glass-cursor__glint" />
      </span>
    </div>
  </>;
}
