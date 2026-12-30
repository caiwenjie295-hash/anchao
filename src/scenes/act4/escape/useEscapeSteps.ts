import { useEffect, useRef, useState } from 'react';
import { playSiteCue } from '../../../media/siteSound';
import { followRoute, route, scaleAt, walkStep, type Point } from '../../act3/walk/floor';
import type { Actor } from '../../act3/walk/useMovement';
import { nearGoal, paths, type Mode } from './path';

const keys = new Map([['w','up'],['arrowup','up'],['a','left'],['arrowleft','left'],
  ['s','down'],['arrowdown','down'],['d','right'],['arrowright','right']]);

export function useEscapeSteps(mode: Mode, locked: boolean) {
  const { floor, start } = paths[mode];
  const [actor, setActor] = useState<Actor>({ ...start, facing: mode === 'note' ? 'right' : 'back', moving: false, phase: 0 });
  const feet = useRef(actor);
  const [pain, setPain] = useState<'clear' | 'caught' | 'limp'>('clear');
  const held = useRef(new Set<string>());
  const way = useRef<Point[]>([]);
  const paused = locked || pain === 'caught' || (mode === 'note' && nearGoal(mode, actor));

  function stop() {
    held.current.clear();
    way.current = [];
  }

  function walkTo(point: Point) {
    if (paused) return;
    stop();
    way.current = route(floor, feet.current, point);
  }

  useEffect(() => {
    if (paused) { stop(); return; }
    const pressed = held.current;
    function down(event: KeyboardEvent) {
      const key = keys.get(event.key.toLowerCase());
      if (!key || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      if (event.repeat) return;
      way.current = [];
      pressed.add(key);
    }
    function up(event: KeyboardEvent) {
      pressed.delete(keys.get(event.key.toLowerCase()) ?? '');
    }
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const p = feet.current;
      const right = Math.floor(p.phase / 2) % 2 === 1;
      const dt = (now - last) / 1000 * (right ? pain === 'limp' ? .41 : .69 : 1);
      last = now;
      if (!pressed.size && !way.current.length && !p.moving) return;
      const direction = {
        x: Number(pressed.has('right')) - Number(pressed.has('left')),
        y: Number(pressed.has('down')) - Number(pressed.has('up')),
      };
      const next = pressed.size ? walkStep(floor, p, direction, dt) : followRoute(floor, p, way.current, dt);
      const dx = next.x - p.x;
      const dy = next.y - p.y;
      const distance = Math.hypot(dx, dy);
      if (distance < .001 && !p.moving) return;
      const caught = mode === 'door' && pain === 'clear' && next.y <= 700;

      if (caught) { stop(); setPain('caught'); }
      const phase = (p.phase + distance / scaleAt(floor, p.y) / 48) % 4;
      if (Math.floor(phase / 2) !== Math.floor(p.phase / 2)) playSiteCue(right ? 'left' : 'right');
      feet.current = {
        ...next, phase, moving: !caught && distance > .001,
        facing: !distance ? p.facing : Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'front' : 'back',
      };
      setActor(feet.current);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stop);
      stop();
    };
  }, [floor, mode, pain, paused]);

  return { actor, pain, walkTo, recover: () => setPain('limp') };
}
