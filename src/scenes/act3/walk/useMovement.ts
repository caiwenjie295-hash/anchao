import { useEffect, useRef, useState } from 'react';
import { followRoute, onFloor, route, scaleAt, walkStep, type Point, type Floor } from './floor';
export type Positions = { start: Point; companion: Point; watch: Point };

export type Actor = Point & { facing: 'left' | 'right' | 'back' | 'front'; moving: boolean; phase: number };
const standing = (p: Point): Actor => ({ ...p, facing: 'back', moving: false, phase: 0 });

function advance(actor: Actor, p: Point, scale: number): Actor {
  const dx = p.x - actor.x;
  const dy = p.y - actor.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.001) return actor.moving ? { ...actor, moving: false } : actor;
  const facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'front' : 'back');
  return { ...p, moving: true, facing, phase: (actor.phase + distance / scale / 42) % 4 };
}

const controls = new Map([['w','up'],['arrowup','up'],['a','left'],['arrowleft','left'],
  ['s','down'],['arrowdown','down'],['d','right'],['arrowright','right']]);

// Mounted once per space. Only interaction events reach the persistent store.
export function useMovement(config: Positions, floor: Floor, paused: boolean, memory: boolean, move: () => void) {
  const [hero, setHero] = useState(() => standing(onFloor(floor, config.start)));
  const [friend, setFriend] = useState(() => standing(onFloor(floor, config.companion)));
  const [target, setTarget] = useState<Point>();
  const path = useRef<Point[]>([]);
  const heldKeys = useRef(new Set<string>());
  const onMove = useRef(move);
  useEffect(() => { onMove.current = move; }, [move]);
  const actors = useRef({ hero, friend });

  function stopWalking() {
    heldKeys.current.clear();
    path.current = [];
    setTarget(undefined);
  }

  function navigate(p: Point) {
    if (paused) return;
    heldKeys.current.clear();
    onMove.current();
    const end = onFloor(floor, p);
    path.current = route(floor, actors.current.hero, end);
    setTarget(end);
  }

  useEffect(() => {
    const keys = heldKeys.current;
    const stop = stopWalking;
    if (paused) { stop(); return; }
    const down = (event: KeyboardEvent) => {
      const key = controls.get(event.key.toLowerCase());
      if (!key || event.altKey || event.metaKey || event.ctrlKey || document.querySelector('[aria-modal=true]')) return;
      event.preventDefault();
      if (!event.repeat) {
        onMove.current();
        path.current = [];
        setTarget(undefined);
        keys.add(key);
      }
    };
    const up = (event: KeyboardEvent) => keys.delete(controls.get(event.key.toLowerCase()) ?? '');
    let last = performance.now();
    let frame = 0;
    let wait = 0.45;
    let destination = memory ? { x: 538, y: 807 } : config.watch;
    let way = route(floor, actors.current.friend, destination);
    const current = actors.current;
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      if (document.hidden || document.querySelector('[aria-modal=true]')) {
        if (keys.size || path.current.length) stop();
        return;
      }
      const p = current.hero;
      const direction = { x: Number(keys.has('right')) - Number(keys.has('left')), y: Number(keys.has('down')) - Number(keys.has('up')) };
      const next = keys.size ? walkStep(floor, p, direction, dt) : followRoute(floor, p, path.current, dt);
      if (!path.current.length && next !== p && !keys.size) setTarget(undefined);
      current.hero = advance(p, next, scaleAt(floor, p.y));
      if (p !== current.hero) setHero(current.hero);
      const f = current.friend;
      wait -= dt;
      if (wait > 0) return;
      if (!way.length && !memory && Math.hypot(next.x - f.x, next.y - f.y) < 55) {
        const side = next.x < 500 ? 1 : -1;
        const options = [config.watch, config.companion,
          onFloor(floor, { x: next.x + 118 * side, y: next.y - 58 }),
          onFloor(floor, { x: next.x - 118 * side, y: next.y + 42 })];
        destination = options.find(q => Math.hypot(q.x - next.x, q.y - next.y) > 103) ?? config.watch;
        wait = 0.12;
        way = route(floor, f, destination);
      }
      current.friend = advance(f, followRoute(floor, f, way, dt * 0.78), scaleAt(floor, f.y));
      if (memory && !way.length && current.friend.facing !== 'right') {
        current.friend = { ...current.friend, facing: 'right' };
      }
      if (f !== current.friend) setFriend(current.friend);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', stop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', stop);
    };
  }, [paused, floor, config, memory]);

  return { hero, friend, target, navigate, stopWalking };
}
