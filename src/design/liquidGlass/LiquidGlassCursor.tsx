import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import './liquidGlassCursor.css';

const LENS_SIZE = 128;
const LENS_RADIUS = LENS_SIZE / 2;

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

async function createRadialDisplacementMapUrl(): Promise<string | null> {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof URL.revokeObjectURL !== 'function') return null;
  const canvas = document.createElement('canvas');
  const size = 128;
  canvas.width = size;
  canvas.height = size;
  let context: CanvasRenderingContext2D | null = null;
  try {
    context = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!context || typeof canvas.toBlob !== 'function') return null;

  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5 - size / 2) / (size / 2);
      const dy = (y + 0.5 - size / 2) / (size / 2);
      const radius = Math.min(Math.hypot(dx, dy), 1);
      const angleX = radius > 0 ? dx / radius : 0;
      const angleY = radius > 0 ? dy / radius : 0;
      const edge = Math.max(0, Math.min(1, (radius - 0.34) / 0.66));
      const easedEdge = edge * edge * (3 - 2 * edge);
      const deflection = 46 * easedEdge;
      const index = (y * size + x) * 4;
      image.data[index] = Math.max(0, Math.min(255, Math.round(128 + angleX * deflection)));
      image.data[index + 1] = Math.max(0, Math.min(255, Math.round(128 + angleY * deflection)));
      image.data[index + 2] = 128;
      image.data[index + 3] = 255;
    }
  }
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
  let svgBackdropFilter = false;
  try {
    svgBackdropFilter = typeof CSS !== 'undefined'
      && CSS.supports('backdrop-filter', 'url(#liquid-glass-displacement)');
  } catch {
    svgBackdropFilter = false;
  }
  const radialMapAvailable = typeof document !== 'undefined'
    && typeof HTMLCanvasElement !== 'undefined'
    && typeof HTMLCanvasElement.prototype.toBlob === 'function'
    && typeof URL.createObjectURL === 'function'
    && typeof URL.revokeObjectURL === 'function';
  return resolveLiquidGlassMode({ finePointer, reducedMotion, reducedTransparency, chromium, svgBackdropFilter, radialMapAvailable });
}

function setVisible(lens: HTMLDivElement | null, visible: boolean) {
  lens?.setAttribute('data-visible', visible ? 'true' : 'false');
}

/** Aceternity liquid-glass reference, adapted to a small pointer-following photo lens. */
export function LiquidGlassCursor({
  hostRef,
  resourceKey,
  enabled = true,
}: {
  hostRef: RefObject<HTMLElement | null>;
  resourceKey: string;
  enabled?: boolean;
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
    let lastPointerAt = 0;
    let lastFrameAt = 0;
    let targetStretch = 0;
    let currentStretch = 0;
    let stretchVelocity = 0;
    let targetAngle = 0;
    let currentAngle = 0;
    let hasTarget = false;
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
        void createRadialDisplacementMapUrl().then((url) => {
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
      hasTarget = false;
      lastPointerAt = 0;
      lastFrameAt = 0;
      springVelocityX = 0;
      springVelocityY = 0;
      targetStretch = 0;
      currentStretch = 0;
      stretchVelocity = 0;
      targetAngle = 0;
      currentAngle = 0;
      setVisible(lens, false);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    const animate = (timestamp: number) => {
      frame = 0;
      if (!hasTarget || modeRef.current === 'disabled') return;
      const dt = Math.max(1 / 240, Math.min(0.04, lastFrameAt ? (timestamp - lastFrameAt) / 1000 : 1 / 60));
      lastFrameAt = timestamp;
      const accelerationX = (targetX - currentX) * 190 - springVelocityX * 27;
      const accelerationY = (targetY - currentY) * 190 - springVelocityY * 27;
      springVelocityX += accelerationX * dt;
      springVelocityY += accelerationY * dt;
      currentX += springVelocityX * dt;
      currentY += springVelocityY * dt;

      targetStretch *= Math.exp(-dt / 0.115);
      const stretchAcceleration = (targetStretch - currentStretch) * 76 - stretchVelocity * 19;
      stretchVelocity += stretchAcceleration * dt;
      currentStretch += stretchVelocity * dt;
      targetAngle *= Math.exp(-dt / 0.32);
      const angleDelta = ((targetAngle - currentAngle + 540) % 360) - 180;
      currentAngle += angleDelta * (1 - Math.exp(-dt * 11));

      const rect = host.getBoundingClientRect();
      const relativeX = currentX - rect.left;
      const relativeY = currentY - rect.top;
      const tiltX = ((relativeY / Math.max(rect.height, 1)) - 0.5) * -5;
      const tiltY = ((relativeX / Math.max(rect.width, 1)) - 0.5) * 5;
      const sampleImage = sampleImageRef.current;
      const sourceImage = host.querySelector<HTMLImageElement>('.photo-viewport__plane > img, img.scene-background');
      if (sampleImage && sourceImage?.complete && sourceImage.naturalWidth > 0) {
        const sourceRect = sourceImage.getBoundingClientRect();
        const sourceStyle = getComputedStyle(sourceImage);
        const sourceUrl = sourceImage.currentSrc || sourceImage.src;
        if (sourceUrl && sampleImage.src !== sourceUrl) sampleImage.src = sourceUrl;
        sampleImage.style.width = `${sourceRect.width}px`;
        sampleImage.style.height = `${sourceRect.height}px`;
        sampleImage.style.left = `${sourceRect.left - rect.left - relativeX + LENS_RADIUS}px`;
        sampleImage.style.top = `${sourceRect.top - rect.top - relativeY + LENS_RADIUS}px`;
        sampleImage.style.objectFit = sourceStyle.objectFit;
        sampleImage.style.objectPosition = sourceStyle.objectPosition;
        sampleImage.parentElement?.setAttribute('data-sampled', 'true');
      } else {
        sampleImage?.parentElement?.setAttribute('data-sampled', 'false');
      }
      lens.style.setProperty('--glass-x', `${relativeX}px`);
      lens.style.setProperty('--glass-y', `${relativeY}px`);
      lens.style.setProperty('--glass-tilt-x', `${tiltX}deg`);
      lens.style.setProperty('--glass-tilt-y', `${tiltY}deg`);
      lens.style.setProperty('--glass-angle', `${currentAngle}deg`);
      lens.style.setProperty('--glass-scale-x', `${1 + currentStretch}`);
      lens.style.setProperty('--glass-scale-y', `${1 - currentStretch * 0.56}`);
      lens.style.setProperty('--glass-inverse-scale-x', `${1 / Math.max(0.75, 1 + currentStretch)}`);
      lens.style.setProperty('--glass-inverse-scale-y', `${1 / Math.max(0.75, 1 - currentStretch * 0.56)}`);
      setVisible(lens, true);
      const positionSettled = Math.hypot(targetX - currentX, targetY - currentY) < 0.1
        && Math.hypot(springVelocityX, springVelocityY) < 1;
      const shapeSettled = Math.abs(currentStretch) < 0.001 && Math.abs(stretchVelocity) < 0.008;
      const angleSettled = Math.abs(targetAngle) < 0.05 && Math.abs(currentAngle) < 0.05;
      if (!positionSettled || !shapeSettled || !angleSettled) frame = requestAnimationFrame(animate);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (modeRef.current === 'disabled' || (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen')) {
        clear();
        return;
      }
      if (event.buttons !== 0 || host.dataset.glassKeyboardActive === 'true') {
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
      const now = performance.now();
      if (lastPointerAt) {
        const elapsed = Math.max(1 / 240, Math.min(0.08, (now - lastPointerAt) / 1000));
        const deltaX = nextX - lastPointerX;
        const deltaY = nextY - lastPointerY;
        const speed = Math.hypot(deltaX, deltaY) / elapsed;
        if (speed > 70) targetAngle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);
        targetStretch = Math.min(0.34, Math.max(targetStretch, speed / 2550));
      }
      targetX = nextX;
      targetY = nextY;
      lastPointerX = nextX;
      lastPointerY = nextY;
      lastPointerAt = now;
      if (!hasTarget) {
        currentX = targetX;
        currentY = targetY;
        springVelocityX = 0;
        springVelocityY = 0;
        currentStretch = 0;
        stretchVelocity = 0;
        targetStretch = 0;
        currentAngle = targetAngle;
        lastFrameAt = 0;
        hasTarget = true;
      }
      if (!frame) frame = requestAnimationFrame(animate);
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.matches(':focus-visible')) host.dataset.glassKeyboardActive = 'true';
      clear();
    };
    const onFocusOut = () => {
      queueMicrotask(() => {
        if (!host.contains(document.activeElement) || !(document.activeElement instanceof HTMLElement && document.activeElement.matches(':focus-visible'))) {
          delete host.dataset.glassKeyboardActive;
        }
      });
    };
    const onPointerDown = () => {
      delete host.dataset.glassKeyboardActive;
      clear();
    };
    const onBlur = () => clear();
    const onViewportChange = () => clear();

    updateMode();
    host.addEventListener('pointermove', onPointerMove);
    host.addEventListener('pointerleave', clear);
    host.addEventListener('pointercancel', clear);
    host.addEventListener('pointerdown', onPointerDown);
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
      host.removeEventListener('pointerleave', clear);
      host.removeEventListener('pointercancel', clear);
      host.removeEventListener('pointerdown', onPointerDown);
      host.removeEventListener('focusin', onFocusIn);
      host.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      media.forEach((query) => query.removeEventListener?.('change', updateMode));
      delete host.dataset.glassKeyboardActive;
    };
  }, [enabled, hostRef, resourceKey]);

  if (!enabled) return null;
  return <>
    {mode === 'refract' && filterMapUrl && <svg className="liquid-glass-cursor__filters" aria-hidden="true" focusable="false">
      <filter id={filterId} x="-12%" y="-12%" width="124%" height="124%" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feImage href={filterMapUrl} x="0" y="0" width={LENS_SIZE} height={LENS_SIZE} preserveAspectRatio="none" result="radial-vector-map" />
        <feDisplacementMap in="SourceGraphic" in2="radial-vector-map" scale="64" xChannelSelector="R" yChannelSelector="G" />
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
          style={mode === 'refract' && filterMapUrl ? { filter: `url(#${filterId}) saturate(1.16) brightness(1.035)` } : undefined}
        ><img ref={sampleImageRef} className="liquid-glass-cursor__sample-image" alt="" aria-hidden="true" draggable="false" /></span>
        <span className="liquid-glass-cursor__tint" />
        <span className="liquid-glass-cursor__rim" />
        <span className="liquid-glass-cursor__glint" />
      </span>
    </div>
  </>;
}
