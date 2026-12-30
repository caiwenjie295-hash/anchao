// Coordinates refer to the uncropped photo, in thousandths of each axis.
// Each horizontal cut describes the accessible strip at the actor's feet.
export type Point = { x: number; y: number };
type Cut = readonly [depth: number, left: number, right: number];
export type Floor = { horizon: number; cuts: readonly Cut[]; heights?: number[] };
export const floors = {
  hall: { horizon: 419, cuts: [[548, 479, 550], [690, 391, 628], [954, 252, 775]] },
  classroom: { horizon: 425, cuts: [[712, 531, 894], [750, 536, 910], [810, 552, 921], [954, 543, 936]] },
  corner: { horizon: 405, cuts: [[706, 362, 485], [782, 343, 508], [845, 316, 921], [958, 270, 945]] },
} as const satisfies Record<string, Floor>;
export type Room = keyof typeof floors;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function onFloor({ cuts }: Floor, p: Point): Point {
  const y = clamp(p.y, cuts[0][0], cuts[cuts.length - 1][0]);
  const i = cuts.findIndex(([depth], index) => index > 0 && depth >= y);
  const [near, left, right] = cuts[i];
  const [far, l, r] = cuts[i - 1];
  const t = (y - far) / (near - far);
  return { x: clamp(p.x, l + t * (left - l), r + t * (right - r)), y };
}

export function scaleAt(floor: Floor, y: number) {
  if (floor.heights) {
    const { cuts, heights } = floor;
    const last = cuts.length - 1;
    const depth = clamp(y, cuts[0][0], cuts[last][0]);
    const i = cuts.findIndex(([d], index) => index > 0 && d >= depth);
    const t = (depth - cuts[i - 1][0]) / (cuts[i][0] - cuts[i - 1][0]);
    return (heights[i - 1] * (1 - t) + heights[i] * t) / 590;
  }
  return (y - floor.horizon) / (floor.cuts[floor.cuts.length - 1][0] - floor.horizon);
}

// A straight segment is inside a strip if both of its ends are inside.
// Split at the first obstructing cut and recheck each side of the bend.
export function route(floor: Floor, from: Point, target: Point): Point[] {
  const end = onFloor(floor, target);
  for (const [y] of floor.cuts) {
    if ((y - from.y) * (y - end.y) >= 0) continue;
    const x = from.x + (end.x - from.x) * (y - from.y) / (end.y - from.y);
    const bend = onFloor(floor, { x, y });
    if (bend.x !== x) return [...route(floor, from, bend), ...route(floor, bend, end)];
  }
  return [end];
}

function stride(floor: Floor, from: Point, seconds: number) {
  return 280 * scaleAt(floor, from.y) * clamp(seconds, 0, 0.05);
}

export function walkStep(floor: Floor, from: Point, direction: Point, seconds: number): Point {
  const speed = stride(floor, from, seconds);
  const gain = speed / Math.max(1, Math.hypot(direction.x, direction.y));
  const x = from.x + direction.x * gain;
  const y = from.y + direction.y * gain * 0.85;
  // Pressing forward against a desk must not slide the actor across the room.
  const projected = onFloor(floor, { x, y });
  if (projected.x !== x && Math.abs(projected.x - from.x) > Math.abs(x - from.x)) {
    return onFloor(floor, { x, y: from.y });
  }
  return projected;
}

export function followRoute(floor: Floor, from: Point, path: Point[], seconds: number) {
  const next = path[0];
  if (!next) return from;
  const direction = { x: next.x - from.x, y: (next.y - from.y) / 0.85 };
  if (Math.hypot(direction.x, direction.y) <= stride(floor, from, seconds)) {
    path.shift();
    return next;
  }
  // Visibility was resolved by route(). Interpolate directly along this
  // segment: keyboard wall rejection can otherwise stick on a steep bend.
  const gain = stride(floor, from, seconds) / Math.hypot(direction.x, direction.y);
  return onFloor(floor, {
    x: from.x + direction.x * gain, y: from.y + direction.y * 0.85 * gain,
  });
}
