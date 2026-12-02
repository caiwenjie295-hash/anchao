import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { InvestigationNavigation } from './investigation/InvestigationNavigation';
import { InvestigationSpotlight } from '../design/photoInteractions/InvestigationSpotlight';
import { LiquidGlassCursor } from '../design/liquidGlass/LiquidGlassCursor';
import type { InvestigationAction, InvestigationActionKind, InvestigationActionState } from './investigation/types';
import './photoViewport.css';
import '../design/photo-spotlight.css';

export interface PhotoMarker {
  id: string;
  label: string;
  /** Optional spoken name independent of the concise visual marker label. */
  ariaLabel?: string;
  x: number;
  y: number;
  kind?: 'object' | 'sound' | 'memory' | 'direction';
  presentation?: 'pin' | 'focus-box';
  /** Optional photo-normalized hit region, centered on x/y and scaled with the image. */
  region?: { width: number; height: number };
  disabled?: boolean;
  active?: boolean;
  guided?: boolean;
  actionKind?: InvestigationActionKind;
  actionState?: InvestigationActionState;
  target?: string;
  reason?: string;
  relatedMaterials?: InvestigationAction['relatedMaterials'];
  onActivate: (trigger: HTMLButtonElement) => void;
  onOpenMaterial?: InvestigationAction['onOpenMaterial'];
}
export interface PhotoViewportProps {
  sceneKey: string;
  imageUrl?: string;
  imageAlt: string;
  hotspots: PhotoMarker[];
  routes: PhotoMarker[];
  children?: ReactNode;
  imageOverlay?: ReactNode;
  /** Optional tap on the displayed image, in fractional image coordinates. */
  onImageTap?: (point: { x: number; y: number }) => void;
  /** Opt-in framing for a photo-led scene; all existing callers keep the uncropped contain default. */
  fit?: PhotoFit;
  /** Optional first view for a real photo-plane detail view. Coordinates are fractions of the image. */
  initialView?: { zoom: number; focus?: { x: number; y: number } };
  transitionDirection?: 'forward' | 'back' | 'fade';
  /** Exploration-only edge vignette; reading and comparison photos stay at their authored brightness. */
  explorationMode?: boolean;
  /** A slightly longer visual handoff for an already-authored key reveal. */
  revealBeat?: boolean;
  /** Show labels only on hover/focus and use an adjustment disclosure on small screens. */
  quietHotspotLabels?: boolean;
  /** Opt-in compact zoom controls for mobile photo stages; other callers keep the full toolbar. */
  compactMobileControls?: boolean;
  /** Use a portrait-friendly crop and a compact tool menu below the photo on phones. */
  matchMobilePhotoAspect?: boolean;
  /** Optional frame-sized investigation veil. Disabled for all existing callers by default. */
  investigationSpotlight?: boolean;
  onImageAvailabilityChange?: (available: boolean) => void;
  /** Lets photo-led callers fall back from an optional wide variant to its original. */
  onImageError?: () => void;
  /** Allow photo-focused callers to retry a failed source without replacing the viewport. */
  onImageRetry?: () => void;
  /** Opt-in pointer spotlight for investigation photos; existing callers stay unchanged. */
  pointerSpotlight?: boolean;
  /** Opt-out for the liquid-glass cursor; by default it appears only on photos with hotspots. */
  liquidGlassCursor?: boolean;
}
export type PhotoFit = 'contain' | 'cover' | 'adaptive';
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const calculatePhotoPanLimits = (planeWidth: number, planeHeight: number, frameWidth: number, frameHeight: number, scale: number) => ({
  x: Math.max(0, (planeWidth * scale - frameWidth) / 2),
  y: Math.max(0, (planeHeight * scale - frameHeight) / 2),
});
export const calculatePhotoFitScale = (
  mode: PhotoFit,
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
) => {
  if (imageWidth <= 0 || imageHeight <= 0 || frameWidth <= 0 || frameHeight <= 0) return 0;
  const horizontal = frameWidth / imageWidth;
  const vertical = frameHeight / imageHeight;
  return mode === 'cover' ? Math.max(horizontal, vertical) : Math.min(horizontal, vertical);
};
export const calculatePhotoInitialOffset = (
  planeWidth: number,
  planeHeight: number,
  frameWidth: number,
  frameHeight: number,
  scale: number,
  focus: { x: number; y: number },
) => {
  const limits = calculatePhotoPanLimits(planeWidth, planeHeight, frameWidth, frameHeight, scale);
  return {
    x: clamp((0.5 - focus.x) * planeWidth * scale, -limits.x, limits.x),
    y: clamp((0.5 - focus.y) * planeHeight * scale, -limits.y, limits.y),
  };
};

const SPOTLIGHT_FILL = 'rgb(0 0 0 / 52%)';
const SPOTLIGHT_CORE_PX = 120;
const SPOTLIGHT_FEATHER_PX = 64;
const SPOTLIGHT_GLOW_REACH_PX = 200;

function prefersSpotlightReducedMotion() {
  try {
    return typeof window === 'undefined' || !window.matchMedia
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return true;
  }
}

function readCssPx(element: Element | null, name: string, fallback: number) {
  if (!element) return fallback;
  const value = Number.parseFloat(getComputedStyle(element).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

function isSpotlightChrome(target: EventTarget | null) {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('[data-photo-control], .photo-viewport__controls, .photo-viewport__overlay'));
}

function fillSpotlightCover(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = SPOTLIGHT_FILL;
  ctx.fillRect(0, 0, width, height);
}

function eraseSpotlightHole(ctx: CanvasRenderingContext2D, x: number, y: number, core: number, feather: number) {
  const outer = Math.max(core + feather, 1);
  const inner = Math.max(Math.min(core - 8, outer), 0);
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, outer);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
  gradient.addColorStop(inner / outer, 'rgba(0, 0, 0, 1)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, outer, 0, Math.PI * 2);
  ctx.fill();
}

function planeCssSize(plane: HTMLElement | null, fallbackWidth: number, fallbackHeight: number) {
  const width = parseFloat(plane?.style.width || '') || fallbackWidth;
  const height = parseFloat(plane?.style.height || '') || fallbackHeight;
  return { width, height };
}

export function PhotoViewport({ sceneKey, imageUrl, imageAlt, hotspots, routes, children, imageOverlay, onImageTap, fit = 'contain', initialView, transitionDirection = 'forward', explorationMode = false, revealBeat = false, quietHotspotLabels = false, compactMobileControls = false, matchMobilePhotoAspect = false, investigationSpotlight = false, pointerSpotlight = false, liquidGlassCursor, onImageAvailabilityChange, onImageError, onImageRetry }: PhotoViewportProps) {
  const [zoom, setZoom] = useState(1);
  const [fullImageView, setFullImageView] = useState(false);
  const [compactViewport, setCompactViewport] = useState(() => compactMobileControls && typeof window !== 'undefined' && window.matchMedia?.('(max-width: 600px)').matches === true);
  const [adjustmentsOpen, setAdjustmentsOpen] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const resourceKey = `${sceneKey}\u0000${imageUrl ?? ''}`;
  const latestResourceKey = useRef(resourceKey);
  latestResourceKey.current = resourceKey;
  const [loadedResourceKey, setLoadedResourceKey] = useState<string | null>(null);
  const [failedResourceKey, setFailedResourceKey] = useState<string | null>(null);
  const [handoffImage, setHandoffImage] = useState<{ url: string; width: number; height: number } | null>(null);
  const imageLoaded = Boolean(imageUrl && loadedResourceKey === resourceKey && imageSize.width > 0 && imageSize.height > 0);
  const showLiquidGlassCursor = liquidGlassCursor ?? hotspots.length > 0;
  const adaptiveFit = frameSize.width > 0 && frameSize.height > 0 && imageSize.width > 0 && imageSize.height > 0
    ? frameSize.width / frameSize.height < imageSize.width / imageSize.height ? 'contain' : 'cover'
    : 'cover';
  const compactPhotoMenu = matchMobilePhotoAspect && compactViewport;
  const canCropMobilePhoto = compactPhotoMenu && imageLoaded && imageSize.width > imageSize.height * 4 / 3;
  const cropMobilePhoto = canCropMobilePhoto && !fullImageView;
  const effectiveFit = fullImageView ? 'contain' : cropMobilePhoto ? 'cover' : fit === 'adaptive' ? adaptiveFit : fit;
  const fullImageControlVisible = canCropMobilePhoto || fit === 'cover' || (fit === 'adaptive' && (effectiveFit === 'cover' || fullImageView));
  const imageFailed = Boolean(imageUrl && failedResourceKey === resourceKey);
  const frame = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const imageTapStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const spotlightCanvasRef = useRef<HTMLCanvasElement>(null);
  const glowLayerRef = useRef<HTMLDivElement>(null);
  const reducedSpotlightRef = useRef(true);
  const spotlightBufferKey = useRef<string | null>(null);
  const lastErasePoint = useRef<{ x: number; y: number } | null>(null);
  const hotspotsRef = useRef(hotspots);
  hotspotsRef.current = hotspots;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const markerGestures = useRef(new Map<number, { markerId: string; startX: number; startY: number; lastX: number; lastY: number; moved: boolean }>());
  const suppressedMarkerClicks = useRef(new Set<string>());
  const markerClickTimers = useRef(new Map<string, number>());
  const pinch = useRef<number | null>(null);
  const pointerMoved = useRef(false);
  const previousResourceKey = useRef(resourceKey);
  const latestLoadedImage = useRef<{ url: string; width: number; height: number } | null>(null);
  const focusedTarget = useRef<{ type: 'frame' } | { type: 'hotspot'; id: string } | null>(null);
  const restoringFocus = useRef(false);
  const handoffTimer = useRef<number | null>(null);
  const initialViewAppliedResource = useRef<string | null>(null);
  const transitionMs = revealBeat ? 420 : 260;

  useEffect(() => {
    if (!compactMobileControls || typeof window === 'undefined') return;
    if (typeof window.matchMedia !== 'function') {
      setCompactViewport(window.innerWidth <= 600);
      return;
    }
    const media = window.matchMedia('(max-width: 600px)');
    const update = () => {
      setCompactViewport(media.matches);
      if (media.matches) setAdjustmentsOpen(false);
    };
    update();
    if (media.addEventListener) media.addEventListener('change', update);
    else media.addListener(update);
    return () => {
      if (media.removeEventListener) media.removeEventListener('change', update);
      else media.removeListener(update);
    };
  }, [compactMobileControls]);

  useEffect(() => { if (compactMobileControls) setAdjustmentsOpen(false); }, [sceneKey, compactMobileControls]);

  const markSpotlightReduced = (reduced: boolean) => {
    reducedSpotlightRef.current = reduced;
    const reducedValue = reduced ? 'true' : 'false';
    if (spotlightCanvasRef.current) spotlightCanvasRef.current.dataset.reduced = reducedValue;
    if (glowLayerRef.current) glowLayerRef.current.dataset.reduced = reducedValue;
  };

  const resetSpotlightGlow = () => {
    const layer = glowLayerRef.current;
    if (!layer) return;
    for (const spot of layer.querySelectorAll<HTMLElement>('[data-glow-id]')) {
      spot.style.setProperty('--spotlight-glow-intensity', '0');
    }
  };

  const updateSpotlightGlow = (clientX: number, clientY: number) => {
    const layer = glowLayerRef.current;
    const plane = planeRef.current;
    if (!layer || !plane || reducedSpotlightRef.current) return;
    const planeRect = plane.getBoundingClientRect();
    if (planeRect.width < 1 || planeRect.height < 1) return;
    const reach = readCssPx(layer, '--spotlight-glow-reach', SPOTLIGHT_GLOW_REACH_PX);
    const css = planeCssSize(plane, planeRect.width, planeRect.height);
    const screenScale = planeRect.width / Math.max(css.width, 1);
    layer.style.setProperty('--spotlight-glow-size', `${(reach * 2) / screenScale}px`);
    for (const spot of layer.querySelectorAll<HTMLElement>('[data-glow-id]')) {
      const marker = hotspotsRef.current.find((item) => item.id === spot.dataset.glowId && !item.disabled);
      if (!marker) {
        spot.style.setProperty('--spotlight-glow-intensity', '0');
        continue;
      }
      const x = planeRect.left + marker.x * planeRect.width;
      const y = planeRect.top + marker.y * planeRect.height;
      const distance = Math.hypot(clientX - x, clientY - y);
      const intensity = distance >= reach ? 0 : 1 - distance / reach;
      spot.style.setProperty('--spotlight-glow-intensity', String(intensity));
    }
  };

  const eraseSpotlightAtPointer = (clientX: number, clientY: number) => {
    if (reducedSpotlightRef.current) return;
    const canvas = spotlightCanvasRef.current;
    const plane = planeRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !plane || !ctx || canvas.width < 1 || canvas.height < 1) return;
    const rect = plane.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const x = (clientX - rect.left) / rect.width * canvas.width;
    const y = (clientY - rect.top) / rect.height * canvas.height;
    const screenToCanvas = canvas.width / rect.width;
    const core = readCssPx(canvas, '--spotlight-core', SPOTLIGHT_CORE_PX) * screenToCanvas;
    const feather = readCssPx(canvas, '--spotlight-feather', SPOTLIGHT_FEATHER_PX) * screenToCanvas;
    const previous = lastErasePoint.current;
    const stamp = (px: number, py: number) => eraseSpotlightHole(ctx, px, py, core, feather);
    if (!previous) stamp(x, y);
    else {
      const dx = x - previous.x;
      const dy = y - previous.y;
      const distance = Math.hypot(dx, dy);
      const step = Math.max(core / 4, 8);
      const count = Math.max(1, Math.ceil(distance / step));
      for (let index = 1; index <= count; index += 1) stamp(previous.x + dx * index / count, previous.y + dy * index / count);
    }
    lastErasePoint.current = { x, y };
  };

  const applySpotlightPointer = (event: { clientX: number; clientY: number; target: EventTarget | null }) => {
    if (!pointerSpotlight || reducedSpotlightRef.current) return;
    updateSpotlightGlow(event.clientX, event.clientY);
    if (isSpotlightChrome(event.target)) return;
    eraseSpotlightAtPointer(event.clientX, event.clientY);
  };

  const leaveSpotlightPointer = () => {
    lastErasePoint.current = null;
    resetSpotlightGlow();
  };

  useLayoutEffect(() => {
    if (!pointerSpotlight || !imageLoaded) {
      if (!imageLoaded) spotlightBufferKey.current = null;
      return;
    }
    const canvas = spotlightCanvasRef.current;
    const plane = planeRef.current;
    if (!canvas || !plane) return;
    const css = planeCssSize(plane, 0, 0);
    if (css.width < 1 || css.height < 1) return;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const nextWidth = Math.max(1, Math.round(css.width * dpr));
    const nextHeight = Math.max(1, Math.round(css.height * dpr));
    const sameResource = spotlightBufferKey.current === resourceKey;
    const sizeChanged = canvas.width !== nextWidth || canvas.height !== nextHeight;
    let preserved: HTMLCanvasElement | null = null;
    if (sameResource && sizeChanged && canvas.width > 0 && canvas.height > 0) {
      preserved = document.createElement('canvas');
      preserved.width = canvas.width;
      preserved.height = canvas.height;
      preserved.getContext('2d')?.drawImage(canvas, 0, 0);
    }
    if (sizeChanged) {
      canvas.width = nextWidth;
      canvas.height = nextHeight;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!sameResource) {
      fillSpotlightCover(ctx, canvas.width, canvas.height);
      lastErasePoint.current = null;
      spotlightBufferKey.current = resourceKey;
    } else if (preserved) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(preserved, 0, 0, canvas.width, canvas.height);
    }
    markSpotlightReduced(prefersSpotlightReducedMotion());
  }, [pointerSpotlight, imageLoaded, resourceKey, imageSize.width, imageSize.height, frameSize.width, frameSize.height, effectiveFit]);

  useEffect(() => {
    if (!pointerSpotlight) return;
    const box = frame.current;
    const sync = () => {
      const reduced = prefersSpotlightReducedMotion();
      markSpotlightReduced(reduced);
      if (reduced) {
        lastErasePoint.current = null;
        resetSpotlightGlow();
      }
    };
    sync();
    const follow = (event: PointerEvent) => { applySpotlightPointer(event); };
    const leave = () => { leaveSpotlightPointer(); };
    box?.addEventListener('pointerenter', follow);
    box?.addEventListener('pointermove', follow);
    box?.addEventListener('pointerleave', leave);
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    media?.addEventListener?.('change', sync);
    return () => {
      box?.removeEventListener('pointerenter', follow);
      box?.removeEventListener('pointermove', follow);
      box?.removeEventListener('pointerleave', leave);
      media?.removeEventListener?.('change', sync);
    };
  }, [pointerSpotlight, sceneKey, imageLoaded]);


  // 审查 P1：sceneKey 变化会重建 key={sceneKey} 子树，frame 节点被替换但组件不重挂载。
  // 依赖 sceneKey 重新绑定观察，并始终读取 ref.current，避免观察已分离的旧节点。
  useEffect(() => {
    let observer: ResizeObserver | null = null;
    const update = () => {
      const element = frame.current;
      if (!element) return;
      const bounds = element.getBoundingClientRect();
      setFrameSize((previous) => previous.width === bounds.width && previous.height === bounds.height
        ? previous
        : { width: bounds.width, height: bounds.height });
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(update);
      const element = frame.current;
      if (element) observer.observe(element);
    } else {
      window.addEventListener('resize', update);
    }
    return () => {
      observer?.disconnect();
      observer = null;
      window.removeEventListener('resize', update);
    };
  }, [sceneKey]);

  const bound = (next: { x: number; y: number }, scale = zoom) => {
    const box = frame.current?.getBoundingClientRect();
    const width = frameSize.width || box?.width || 0;
    const height = frameSize.height || box?.height || 0;
    const currentFit = imageLoaded && imageSize.width > 0 && imageSize.height > 0 && width > 0 && height > 0
      ? calculatePhotoFitScale(effectiveFit, imageSize.width, imageSize.height, width, height)
      : 0;
    const planeWidth = imageSize.width * currentFit;
    const planeHeight = imageSize.height * currentFit;
    // Bounds follow the exact plane used for this selected fit, per axis.
    const { x: maxX, y: maxY } = calculatePhotoPanLimits(planeWidth, planeHeight, width, height, scale);
    return {
      x: clamp(next.x, -maxX, maxX),
      y: clamp(next.y, -maxY, maxY),
    };
  };
  const changeZoom = (value: number) => {
    const next = clamp(value, 1, 3);
    setZoom(next);
    setOffset((previous) => bound(previous, next));
  };
  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setFullImageView(false);
    pointers.current.clear();
  }, [sceneKey]);
  // 工单 §16.2：imageUrl 变化时必须使上一张图的尺寸失效，
  // 否则新图会沿用旧图的 content plane，出现拉伸或热点串图。
  useEffect(() => {
    setImageSize({ width: 0, height: 0 });
    setLoadedResourceKey(null);
    setFailedResourceKey(null);
    latestLoadedImage.current = null;
  }, [resourceKey]);
  useEffect(() => { onImageAvailabilityChange?.(imageLoaded); }, [resourceKey, imageLoaded, onImageAvailabilityChange]);
  useEffect(() => {
    setOffset((previous) => {
      const next = bound(previous, zoom);
      return next.x === previous.x && next.y === previous.y ? previous : next;
    });
  }, [frameSize.width, frameSize.height, imageSize.width, imageSize.height, imageLoaded, zoom]);
  useEffect(() => {
    if (!initialView || !imageLoaded || frameSize.width <= 0 || frameSize.height <= 0 || initialViewAppliedResource.current === resourceKey) return;
    const nextZoom = clamp(initialView.zoom, 1, 3);
    const imageFit = calculatePhotoFitScale(effectiveFit, imageSize.width, imageSize.height, frameSize.width, frameSize.height);
    const focus = initialView.focus ?? { x: 0.5, y: 0.5 };
    const nextOffset = calculatePhotoInitialOffset(
      imageSize.width * imageFit,
      imageSize.height * imageFit,
      frameSize.width,
      frameSize.height,
      nextZoom,
      { x: clamp(focus.x, 0, 1), y: clamp(focus.y, 0, 1) },
    );
    setZoom(nextZoom);
    setOffset(bound(nextOffset, nextZoom));
    initialViewAppliedResource.current = resourceKey;
  }, [initialView, imageLoaded, imageSize.width, imageSize.height, frameSize.width, frameSize.height, resourceKey, effectiveFit]);

  // Swap the story scene immediately; this short crossfade is presentation only and never gates an action.
  useLayoutEffect(() => {
    if (handoffTimer.current !== null) {
      window.clearTimeout(handoffTimer.current);
      handoffTimer.current = null;
    }
    if (previousResourceKey.current === resourceKey) return;
    previousResourceKey.current = resourceKey;
    const previousImage = latestLoadedImage.current;
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    if (!previousImage || reducedMotion || !imageUrl || previousImage.url === imageUrl) {
      setHandoffImage(null);
    } else {
      setHandoffImage(previousImage);
      handoffTimer.current = window.setTimeout(() => {
        handoffTimer.current = null;
        setHandoffImage(null);
      }, transitionMs + 40);
    }
  }, [resourceKey]);

  useEffect(() => () => {
    if (handoffTimer.current !== null) window.clearTimeout(handoffTimer.current);
    handoffTimer.current = null;
    for (const timer of markerClickTimers.current.values()) window.clearTimeout(timer);
    markerClickTimers.current.clear();
    markerGestures.current.clear();
  }, []);

  // The frame subtree is replaced on a lens change. Preserve keyboard focus on the frame or the
  // same hotspot so the visual handoff does not interrupt exploration.
  useLayoutEffect(() => {
    const target = focusedTarget.current;
    if (!target) return;
    if (target.type === 'hotspot' && imageLoaded) {
      const escapedId = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(target.id) : target.id.replace(/["\\]/g, '\\$&');
      const matchingHotspot = frame.current?.querySelector<HTMLButtonElement>(`[data-clue-id="${escapedId}"]`);
      if (matchingHotspot) {
        restoringFocus.current = true;
        matchingHotspot.focus({ preventScroll: true });
        restoringFocus.current = false;
        return;
      }
    }
    restoringFocus.current = true;
    frame.current?.focus({ preventScroll: true });
    restoringFocus.current = false;
  }, [sceneKey, imageLoaded]);

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const fitScale = imageLoaded && imageSize.width > 0 && imageSize.height > 0 && frameSize.width > 0 && frameSize.height > 0
    ? calculatePhotoFitScale(effectiveFit, imageSize.width, imageSize.height, frameSize.width, frameSize.height)
    : 0;
  const currentPanLimits = calculatePhotoPanLimits(
    imageSize.width * fitScale,
    imageSize.height * fitScale,
    frameSize.width,
    frameSize.height,
    zoom,
  );
  const planeStyle: CSSProperties = fitScale > 0
    ? { width: imageSize.width * fitScale, height: imageSize.height * fitScale }
    : { width: 0, height: 0, visibility: 'hidden' };
  const worldTransform = 'translate(' + offset.x + 'px, ' + offset.y + 'px) scale(' + zoom + ')';
  const routeActions: InvestigationAction[] = routes.map((route) => ({
    actionId: route.id,
    kind: route.actionKind ?? (route.kind === 'direction' ? 'move' : 'story'),
    target: route.target,
    label: route.label,
    state: route.actionState ?? (route.disabled ? 'completed' : 'ready'),
    reason: route.reason,
    relatedMaterials: route.relatedMaterials,
    onActivate: (trigger) => route.onActivate(trigger),
    onOpenMaterial: route.onOpenMaterial,
  }));
  const ensureMarkerVisible = (marker: HTMLButtonElement) => {
    if (effectiveFit !== 'cover' && marker.dataset.region !== 'true') return;
    const frameRect = frame.current?.getBoundingClientRect();
    const markerRect = marker.getBoundingClientRect();
    if (!frameRect || frameRect.width <= 0 || frameRect.height <= 0) return;
    const inset = 10;
    const label = marker.querySelector<HTMLElement>('.photo-viewport__marker-label');
    const labelRect = label?.getBoundingClientRect();
    const labelVisible = quietHotspotLabels && label && getComputedStyle(label).display !== 'none' && labelRect && labelRect.width > 0 && labelRect.height > 0;
    const oversizedRegion = Boolean(marker.dataset.region === 'true'
      && (markerRect.width > frameRect.width - inset * 2 || markerRect.height > frameRect.height - inset * 2));
    let targetRect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'> = markerRect;
    if (oversizedRegion) {
      if (labelVisible && labelRect) targetRect = labelRect;
      else {
        const centerX = markerRect.left + markerRect.width / 2;
        const centerY = markerRect.top + markerRect.height / 2;
        targetRect = { left: centerX - 22, right: centerX + 22, top: centerY - 22, bottom: centerY + 22 };
      }
    } else if (labelVisible && labelRect) {
      targetRect = {
        left: Math.min(markerRect.left, labelRect.left),
        right: Math.max(markerRect.right, labelRect.right),
        top: Math.min(markerRect.top, labelRect.top),
        bottom: Math.max(markerRect.bottom, labelRect.bottom),
      };
    }
    const dx = targetRect.left < frameRect.left + inset
      ? frameRect.left + inset - targetRect.left
      : targetRect.right > frameRect.right - inset
        ? frameRect.right - inset - targetRect.right
        : 0;
    const dy = targetRect.top < frameRect.top + inset
      ? frameRect.top + inset - targetRect.top
      : targetRect.bottom > frameRect.bottom - inset
        ? frameRect.bottom - inset - targetRect.bottom
        : 0;
    if ((dx || dy) && (effectiveFit === 'cover' || marker.dataset.region === 'true')) setOffset((previous) => {
      const markerMarginX = labelVisible && labelRect ? Math.max(38, labelRect.width / 2 + 8) : 38;
      const markerMarginY = labelVisible && labelRect ? Math.max(38, labelRect.height + 8) : 38;
      return {
        x: clamp(previous.x + dx, -currentPanLimits.x - markerMarginX, currentPanLimits.x + markerMarginX),
        y: clamp(previous.y + dy, -currentPanLimits.y - markerMarginY, currentPanLimits.y + markerMarginY),
      };
    });
  };
  const beginMarkerGesture = (event: ReactPointerEvent<HTMLButtonElement>, marker: PhotoMarker) => {
    event.stopPropagation();
    if (!marker.region || (typeof event.button === 'number' && event.button !== 0)) return;
    const oldTimer = markerClickTimers.current.get(marker.id);
    if (oldTimer !== undefined) window.clearTimeout(oldTimer);
    markerClickTimers.current.delete(marker.id);
    suppressedMarkerClicks.current.delete(marker.id);
    if (pointers.current.size === 0) pointerMoved.current = false;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pinch.current = pointers.current.size === 2 ? distance() : null;
    markerGestures.current.set(event.pointerId, {
      markerId: marker.id,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
    });
    if (pointers.current.size > 1) {
      pointerMoved.current = true;
      for (const activeGesture of markerGestures.current.values()) activeGesture.moved = true;
    }
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional in older browsers. */ }
  };
  const moveMarkerGesture = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const gesture = markerGestures.current.get(event.pointerId);
    if (!gesture) return;
    event.stopPropagation();
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size >= 2 && imageLoaded) {
      const now = distance();
      if (pinch.current && pinch.current > 0) changeZoom(zoom * now / pinch.current);
      pinch.current = now;
      pointerMoved.current = true;
      for (const [pointerId, activeGesture] of markerGestures.current) {
        activeGesture.moved = true;
        const point = pointers.current.get(pointerId);
        if (point) { activeGesture.lastX = point.x; activeGesture.lastY = point.y; }
      }
      event.preventDefault();
      return;
    }
    const dx = event.clientX - gesture.lastX;
    const dy = event.clientY - gesture.lastY;
    if (!gesture.moved && Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) < 7) return;
    gesture.moved = true;
    gesture.lastX = event.clientX;
    gesture.lastY = event.clientY;
    event.preventDefault();
    setOffset((previous) => bound({ x: previous.x + dx, y: previous.y + dy }));
  };
  const endMarkerGesture = (event: ReactPointerEvent<HTMLButtonElement>, canceled = false) => {
    const gesture = markerGestures.current.get(event.pointerId);
    if (!gesture) return;
    event.stopPropagation();
    markerGestures.current.delete(event.pointerId);
    pointers.current.delete(event.pointerId);
    pinch.current = null;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* Capture may already be released. */ }
    if (!gesture.moved || canceled) return;
    event.preventDefault();
    suppressedMarkerClicks.current.add(gesture.markerId);
    const oldTimer = markerClickTimers.current.get(gesture.markerId);
    if (oldTimer !== undefined) window.clearTimeout(oldTimer);
    markerClickTimers.current.set(gesture.markerId, window.setTimeout(() => {
      suppressedMarkerClicks.current.delete(gesture.markerId);
      markerClickTimers.current.delete(gesture.markerId);
    }, 450));
  };
  const activateMarker = (event: ReactMouseEvent<HTMLButtonElement>, marker: PhotoMarker) => {
    if (event.detail > 0 && suppressedMarkerClicks.current.has(marker.id)) {
      event.preventDefault();
      event.stopPropagation();
      suppressedMarkerClicks.current.delete(marker.id);
      const timer = markerClickTimers.current.get(marker.id);
      if (timer !== undefined) window.clearTimeout(timer);
      markerClickTimers.current.delete(marker.id);
      return;
    }
    marker.onActivate(event.currentTarget);
  };

  const zoomIn = <button type="button" className={effectiveFit === 'cover' ? 'photo-viewport__zoom-in' : undefined}
    onClick={() => changeZoom(zoom + 0.25)} aria-label={effectiveFit === 'cover' ? '放大画面' : '放大'}>{compactPhotoMenu || effectiveFit === 'cover' ? '放大' : '＋'}</button>;
  const zoomOut = <button type="button" onClick={() => changeZoom(zoom - 0.25)} aria-label="缩小">−</button>;
  const scaleLabel = <span>{Math.round(zoom * 100)}%</span>;
  const resetView = <button type="button" onClick={() => { setFullImageView(false); changeZoom(1); setOffset({ x: 0, y: 0 }); }}>复位</button>;
  const toggleFullImage = fullImageControlVisible && <button type="button" className="photo-viewport__full-image" aria-pressed={fullImageView}
    onClick={() => { setFullImageView((current) => !current); setZoom(1); setOffset({ x: 0, y: 0 }); }}>{fullImageView ? '铺满画面' : '全图查看'}</button>;
  const controls = <div className={'photo-viewport__controls' + (compactMobileControls ? ' photo-viewport__controls--compact-mobile' : '')} aria-label="画面操作" data-photo-control={compactMobileControls ? true : undefined}>
    {compactMobileControls ? <>
      {!compactPhotoMenu && <>{zoomIn}{toggleFullImage}</>}
      <details className="photo-viewport__adjustments" open={!compactViewport || adjustmentsOpen} onToggle={(event) => {
        if (compactViewport) setAdjustmentsOpen(event.currentTarget.open);
      }}>
        <summary aria-label={adjustmentsOpen ? '关闭缩放调节' : '打开缩放调节'}>{compactPhotoMenu ? '看图' : '调节'}</summary>
        <div className="photo-viewport__adjustment-panel">
          {compactPhotoMenu && <>{zoomIn}{toggleFullImage}</>}
          {zoomOut}{scaleLabel}{resetView}
        </div>
      </details>
    </> : <>{zoomOut}{scaleLabel}{zoomIn}{toggleFullImage}{resetView}</>}
  </div>;

  return (
    <div className={'photo-viewport photo-viewport--' + transitionDirection + (explorationMode ? ' photo-viewport--exploration' : '') + (effectiveFit === 'cover' ? ' photo-viewport--cover' : '') + (quietHotspotLabels ? ' photo-viewport--quiet-hotspot-labels' : '') + (pointerSpotlight ? ' photo-viewport--spotlight' : '') + (matchMobilePhotoAspect ? ' photo-viewport--mobile-aspect' : '')}
      style={matchMobilePhotoAspect && imageLoaded ? { '--photo-aspect': cropMobilePhoto ? '4 / 3' : `${imageSize.width} / ${imageSize.height}` } as CSSProperties : undefined}>
      <div className={'photo-viewport__scene' + (handoffImage ? ' is-transitioning' : '')} key={sceneKey} style={{ '--scene-transition-ms': `${transitionMs}ms` } as CSSProperties} onFocusCapture={(event) => {
        if (restoringFocus.current) return;
        const target = event.target as HTMLElement;
        const marker = target.closest<HTMLButtonElement>('[data-clue-id]');
        focusedTarget.current = marker ? { type: 'hotspot', id: marker.dataset.clueId ?? '' } : target.classList.contains('photo-viewport__frame') ? { type: 'frame' } : null;
      }}>
        {handoffImage && <div className="photo-viewport__handoff" aria-hidden="true"><img src={handoffImage.url} alt="" style={{ aspectRatio: `${handoffImage.width} / ${handoffImage.height}` }} /></div>}
      <div
        ref={frame}
        className="photo-viewport__frame"
        tabIndex={0}
        aria-label={imageAlt + '。方向键平移，加减键缩放，0 复位。'}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          const step = 45;
          if (event.key === '+' || event.key === '=') changeZoom(zoom + 0.25);
          else if (event.key === '-') changeZoom(zoom - 0.25);
          else if (event.key === '0') { setFullImageView(false); changeZoom(1); setOffset({ x: 0, y: 0 }); }
          else if (event.key.startsWith('Arrow')) {
            setOffset(bound({
              x: offset.x + (event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0),
              y: offset.y + (event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0),
            }));
          } else return;
          event.preventDefault();
        }}
        onWheel={(event) => {
          if ((event.target as HTMLElement).closest('[data-photo-control]')) return;
          if (imageLoaded) changeZoom(zoom + (event.deltaY < 0 ? 0.2 : -0.2));
        }}
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest('button, summary, a, input, select, textarea, [role="button"], [data-photo-control]')) return;
          if (onImageTap && event.button !== 0) return;
          if (onImageTap) imageTapStart.current = pointers.current.size === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
          frame.current?.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          pinch.current = pointers.current.size === 2 ? distance() : null;
          pointerMoved.current = false;
        }}
        onPointerEnter={(event) => {
          applySpotlightPointer(event);
        }}
        onPointerMove={(event) => {
          applySpotlightPointer(event);
          const prior = pointers.current.get(event.pointerId);
          if (!prior) return;
          const tap = imageTapStart.current;
          if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 6) imageTapStart.current = null;
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (pointers.current.size >= 2 && imageLoaded) {
            const now = distance();
            if (pinch.current) changeZoom(zoom * now / pinch.current);
            pinch.current = now;
            pointerMoved.current = true;
          } else if (imageLoaded && (zoom > 1 || currentPanLimits.x > 0 || currentPanLimits.y > 0)) {
            const dx = event.clientX - prior.x;
            const dy = event.clientY - prior.y;
            if (Math.abs(dx) + Math.abs(dy) > 0) {
              setOffset(bound({ x: offset.x + dx, y: offset.y + dy }));
              pointerMoved.current = true;
            }
          }
        }}
        onPointerUp={(event) => {
          const tap = imageTapStart.current;
          imageTapStart.current = null;
          pointers.current.delete(event.pointerId);
          pinch.current = null;
          if (onImageTap) {
            const rect = planeRef.current?.getBoundingClientRect();
            if (!tap || tap.id !== event.pointerId || !imageLoaded || pointerMoved.current || !rect?.width || !rect.height) return;
            const x = (event.clientX - rect.left) / rect.width;
            const y = (event.clientY - rect.top) / rect.height;
            if (x >= 0 && x <= 1 && y >= 0 && y <= 1) onImageTap({ x, y });
            return;
          }
          if (!pointerMoved.current && imageLoaded && event.target === frame.current) changeZoom(zoom === 1 ? 1.7 : 1);
        }}
        onPointerCancel={(event) => { pointers.current.delete(event.pointerId); pinch.current = null; imageTapStart.current = null; }}
        onPointerLeave={() => {
          leaveSpotlightPointer();
        }}
      >
        <div className="photo-viewport__world" style={{ transform: worldTransform }}>
          {imageUrl && <div ref={planeRef} className="photo-viewport__plane" style={planeStyle}>
            <img
              key={resourceKey}
              src={imageUrl}
              alt={imageLoaded ? imageAlt : ''}
              aria-hidden={!imageLoaded}
              draggable={false}
              data-resource-key={resourceKey}
              onLoad={(event) => {
                if (latestResourceKey.current !== resourceKey || event.currentTarget.dataset.resourceKey !== resourceKey) return;
                const expectedUrl = new URL(imageUrl!, document.baseURI).href;
                if (event.currentTarget.currentSrc && event.currentTarget.currentSrc !== expectedUrl) return;
                const { naturalWidth, naturalHeight } = event.currentTarget;
                if (naturalWidth <= 0 || naturalHeight <= 0) return;
                setImageSize({ width: naturalWidth, height: naturalHeight });
                latestLoadedImage.current = { url: imageUrl!, width: naturalWidth, height: naturalHeight };
                setLoadedResourceKey(resourceKey);
                setFailedResourceKey(null);
              }}
              onError={(event) => {
                if (latestResourceKey.current !== resourceKey || event.currentTarget.dataset.resourceKey !== resourceKey) return;
                const expectedUrl = new URL(imageUrl!, document.baseURI).href;
                if (event.currentTarget.currentSrc && event.currentTarget.currentSrc !== expectedUrl) return;
                setFailedResourceKey(resourceKey);
                setLoadedResourceKey(null);
                setImageSize({ width: 0, height: 0 });
                onImageError?.();
              }}
            />
            {pointerSpotlight && imageLoaded && (
              <canvas ref={spotlightCanvasRef} className="photo-viewport__spotlight" aria-hidden="true" style={{ pointerEvents: 'none' }} />
            )}
            {pointerSpotlight && imageLoaded && (
              <div ref={glowLayerRef} className="photo-viewport__spotlight-glow" aria-hidden="true" style={{ pointerEvents: 'none' }}>
                {hotspots.filter((marker) => !marker.disabled).map((marker) => (
                  <span
                    key={marker.id}
                    data-glow-id={marker.id}
                    data-observed={marker.active || undefined}
                    className="photo-viewport__spotlight-glow-spot"
                    style={{
                      '--marker-x': (marker.x * 100) + '%',
                      '--marker-y': (marker.y * 100) + '%',
                      '--spotlight-glow-intensity': 0,
                    } as CSSProperties}
                  />
                ))}
              </div>
            )}
            {imageLoaded && imageOverlay && <div className="photo-viewport__image-overlay">{imageOverlay}</div>}
          </div>}
        </div>
        {imageLoaded && hotspots.length > 0 && (
          <div className="photo-viewport__marker-layer" style={{ transform: worldTransform }}>
            <div className="photo-viewport__marker-plane" style={planeStyle}>
              {hotspots.map((marker) => (
                <button
                  key={marker.id}
                  data-clue-id={marker.id}
                  data-region={marker.region ? 'true' : undefined}
                  data-guided={marker.guided || undefined}
                  type="button"
                  className={'photo-viewport__marker photo-viewport__marker--' + (marker.kind ?? 'object') + (marker.presentation === 'focus-box' ? ' photo-viewport__marker--focus-box' : '') + (marker.region ? ' photo-viewport__marker--region' : '') + (marker.active ? ' photo-viewport__marker--active' : '')}
                  style={{
                    '--marker-x': (marker.x * 100) + '%',
                    '--marker-y': (marker.y * 100) + '%',
                    '--marker-scale': marker.region ? 1 : 1 / zoom,
                    ...(marker.region ? {
                      '--marker-region-width': (marker.region.width * 100) + '%',
                      '--marker-region-height': (marker.region.height * 100) + '%',
                      '--marker-hit-size': (44 / zoom) + 'px',
                      '--marker-label-scale': 1 / zoom,
                      '--marker-label-left': marker.x < 0.18 ? '0%' : marker.x > 0.82 ? '100%' : '50%',
                      '--marker-label-shift-x': marker.x < 0.18 ? '0%' : marker.x > 0.82 ? '-100%' : '-50%',
                      '--marker-label-top': marker.y > 0.82 ? 'auto' : matchMobilePhotoAspect ? 'calc(50% + 13px)' : 'calc(100% + 2px)',
                      '--marker-label-bottom': marker.y > 0.82 ? matchMobilePhotoAspect ? 'calc(50% + 13px)' : 'calc(100% + 2px)' : 'auto',
                      '--marker-label-origin': marker.y > 0.82
                        ? marker.x < 0.18 ? 'bottom left' : marker.x > 0.82 ? 'bottom right' : 'bottom center'
                        : marker.x < 0.18 ? 'top left' : marker.x > 0.82 ? 'top right' : 'top center',
                    } : {}),
                  } as CSSProperties}
                  disabled={marker.disabled}
                  title={marker.ariaLabel ?? marker.label}
                  aria-label={marker.ariaLabel ?? marker.label}
                  onPointerDown={(event) => beginMarkerGesture(event, marker)}
                  onPointerMove={moveMarkerGesture}
                  onPointerUp={(event) => endMarkerGesture(event)}
                  onPointerCancel={(event) => endMarkerGesture(event, true)}
                  onLostPointerCapture={(event) => {
                    markerGestures.current.delete(event.pointerId);
                    pointers.current.delete(event.pointerId);
                    pinch.current = null;
                  }}
                  onFocus={(event) => ensureMarkerVisible(event.currentTarget)}
                  onClick={(event) => activateMarker(event, marker)}
                >
                  <span aria-hidden="true">{marker.presentation === 'focus-box' ? '＋' : marker.kind === 'sound' ? '◖))' : marker.kind === 'memory' ? '◌' : '＋'}</span>
                  <span className="photo-viewport__marker-label">{marker.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {imageLoaded && investigationSpotlight && !pointerSpotlight && <InvestigationSpotlight key={resourceKey} frameRef={frame} />}
        {imageLoaded && showLiquidGlassCursor && <LiquidGlassCursor key={resourceKey} hostRef={frame} resourceKey={resourceKey} hotspotTint={pointerSpotlight} />}
        {imageUrl && !imageLoaded && <div className="photo-viewport__load-state" role="status">{imageFailed ? `${imageAlt}载入失败。可从下方文字线索继续调查。` : `正在载入${imageAlt}…`}</div>}
        {!imageUrl && <div className="photo-viewport__missing" role="img" aria-label={imageAlt}>眼前的景象隐入暗处。可从文字线索继续调查</div>}
        {!compactPhotoMenu && controls}
        {children && <div className="photo-viewport__overlay">{children}</div>}
      </div>
      {compactPhotoMenu && controls}
      </div>
      {routeActions.length > 0 && <div className="photo-viewport__fixed-operations"><InvestigationNavigation actions={routeActions} compact /></div>}
      {(!imageUrl || imageFailed || !imageLoaded) && hotspots.length > 0 && (
        <nav className="photo-viewport__fallback" aria-label="无图文字入口">
          {imageFailed && onImageRetry && <button type="button" className="photo-viewport__retry" onClick={onImageRetry}>重试加载照片</button>}
          {hotspots.map((marker) => (
            <button key={marker.id} type="button" disabled={marker.disabled} onClick={(event) => marker.onActivate(event.currentTarget)}>{marker.label}</button>
          ))}
        </nav>
      )}
    </div>
  );
}
