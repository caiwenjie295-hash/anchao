import { expect, it } from 'vitest';
import { floors, followRoute, onFloor, route, scaleAt, walkStep } from './floor';

for (const [room, floor] of Object.entries(floors)) {
  it(room + ' keeps both directions of click travel inside the walkable polygon', () => {
    const far = onFloor(floor, { x: 0, y: 0 });
    const near = onFloor(floor, { x: 1000, y: 1000 });
    expect(scaleAt(floor, far.y)).toBeLessThan(scaleAt(floor, near.y));
    for (const [start, end] of [[near, far], [far, near]]) {
      const path = route(floor, start, end);
      if (room === "corner") expect(path.length).toBeGreaterThan(1);
      let p = start;
      for (let i = 0; i < 600 && path.length; i++) {
        const next = followRoute(floor, p, path, 1 / 60);
        expect(next).toEqual(onFloor(floor, next));
        expect(Math.hypot(next.x - p.x, next.y - p.y)).toBeLessThan(5);
        p = next;
      }
      expect(p).toEqual(end);
    }
  });
}
it('caps long frames and stops at the far wall', () => {
  const p = { x: 500, y: 954 };
  const up = { x: 0, y: -1 };
  expect(walkStep(floors.hall, p, up, 10).y).toBeGreaterThan(940);
  expect(walkStep(floors.hall, { ...p, y: 548 }, up, 1)).toEqual({ ...p, y: 548 });
});
it('does not teleport sideways on contact with the classroom desks', () => {
  const p = { x: 536, y: 750 };
  expect(walkStep(floors.classroom, p, { x: 0, y: 1 }, 1 / 60)).toEqual(p);
});
