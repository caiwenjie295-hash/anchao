import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';

export type PhotoPoint = { x: number; y: number };

export type EvidenceCrop = {
  source: string;
  point: PhotoPoint;
  aspectRatio: number;
  magnification: number;
};

export function T07Crop({ crop }: { crop: EvidenceCrop }) {
  const width = crop.magnification * crop.aspectRatio * 100;
  const height = crop.magnification * 100;
  const left = Math.min(0, Math.max(100 - width, 50 - crop.point.x * width));
  const top = Math.min(0, Math.max(100 - height, 50 - crop.point.y * height));
  return <span className="t07-crop" aria-hidden="true">
    <img src={crop.source} alt="" style={{
      width: `${width}%`,
      height: `${height}%`,
      left: `${left}%`,
      top: `${top}%`,
    }} />
  </span>;
}

type MotionTarget = RefObject<HTMLElement | null>;

const travelTo = (from: DOMRectReadOnly, to: DOMRectReadOnly) =>
  `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width}, ${to.height / from.height})`;

const measuredTarget = (ref: MotionTarget): DOMRect | undefined => {
  const target = ref.current?.getBoundingClientRect();
  return target && target.width > 0 && target.height > 0 ? target : undefined;
};

export function T07SnapshotFlight({ source, from, target, onArrive }: {
  source: string;
  from: DOMRectReadOnly;
  target: MotionTarget;
  onArrive: () => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const arrive = useRef(onArrive);
  arrive.current = onArrive;

  useLayoutEffect(() => {
    const element = node.current;
    const thumb = target.current?.querySelector('img');
    const tray = target.current?.closest('.t07-player__tray');
    const initial = thumb?.getBoundingClientRect();
    const trayBounds = tray?.getBoundingClientRect();
    if (tray && initial && trayBounds && initial.right > trayBounds.right) tray.scrollLeft += initial.right - trayBounds.right;
    const to = thumb?.getBoundingClientRect() ?? measuredTarget(target);
    if (!element?.animate || !to?.width || !to.height) { arrive.current(); return; }
    const animation = element.animate([
      { transform: 'none', opacity: .93 },
      { transform: travelTo(from, to), opacity: .9 },
    ], { duration: 330, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'both' });
    animation.onfinish = () => arrive.current();
    return () => { animation.onfinish = null; animation.cancel(); };
  }, [from, target]);

  return createPortal(<div ref={node} className="t07-snapshot-flight" aria-hidden="true"
    style={{ left: from.x, top: from.y, width: from.width, height: from.height }}>
    <img src={source} alt="" />
  </div>, document.body);
}

export function T07MatchReveal({ crops, target, onArrive }: {
  crops: readonly [EvidenceCrop, EvidenceCrop];
  target: MotionTarget;
  onArrive: () => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const arrive = useRef(onArrive);
  arrive.current = onArrive;

  useLayoutEffect(() => {
    let flight: Animation | undefined;
    const timer = window.setTimeout(() => {
      const element = node.current;
      const from = element?.getBoundingClientRect();
      const to = measuredTarget(target);
      if (!element?.animate || !from?.width || !from.height || !to) { arrive.current(); return; }
      flight = element.animate([
        { transform: 'none', opacity: 1 },
        { transform: travelTo(from, to), opacity: .18 },
      ], { duration: 370, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'both' });
      flight.onfinish = () => arrive.current();
    }, 1180);
    return () => {
      window.clearTimeout(timer);
      if (flight) { flight.onfinish = null; flight.cancel(); }
    };
  }, [target]);

  return createPortal(<div className="t07-match-reveal" aria-hidden="true">
    <div ref={node} className="t07-match-reveal__card">
      <div className="t07-match-reveal__pair"><T07Crop crop={crops[0]} /><T07Crop crop={crops[1]} /></div>
      <p>石砌开口 · 形制一致</p>
    </div>
  </div>, document.body);
}

export function T07MatchLine({ panel }: { panel: RefObject<HTMLDivElement | null> }) {
  const [points, setPoints] = useState<{ start: PhotoPoint; end: PhotoPoint } | null>(null);

  useLayoutEffect(() => {
    const surface = panel.current;
    if (!surface) return;
    const pins = surface.querySelectorAll('[data-match-point]');
    if (pins.length !== 2) return;
    const update = () => {
      const bounds = surface.getBoundingClientRect();
      const centers = [...pins].map((pin) => {
        const rect = pin.getBoundingClientRect();
        return { x: rect.left + rect.width / 2 - bounds.left, y: rect.top + rect.height / 2 - bounds.top };
      });
      setPoints({ start: centers[0], end: centers[1] });
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(surface);
    surface.querySelectorAll('figure').forEach((item) => observer?.observe(item));
    window.addEventListener('resize', update);
    return () => { observer?.disconnect(); window.removeEventListener('resize', update); };
  }, [panel]);

  return points && <svg className="t07-match-line" aria-hidden="true">
    <line x1={points.start.x} y1={points.start.y} x2={points.end.x} y2={points.end.y} pathLength={1} />
  </svg>;
}
