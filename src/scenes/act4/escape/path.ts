import { floors, type Floor, type Point } from '../../act3/walk/floor';

export type Mode = 'note' | 'door';

// The live building is seen from the other end. Register the clean photographs
// to the same thousandth grid as Act III, moving the vanishing point to the light.
export const paths: Record<Mode, { floor: Floor; start: Point; goal: Point; image: string }> = {
  note: {
    image: 'IMG_A4_T09_001',
    floor: { ...floors.corner, cuts: [[733, 218, 329], [855, 177, 555], [937, 124, 577]] },
    start: { x: 293, y: 892 }, goal: { x: 552, y: 875 },
  },
  door: {
    image: 'IMG_A4_T09_004',
    floor: { ...floors.hall, cuts: [[503, 540, 593], [673, 364, 723], [954, 171, 916]] },
    start: { x: 552, y: 910 }, goal: { x: 565, y: 512 },
  },
};

export function nearGoal(mode: Mode, feet: Point) {
  const goal = paths[mode].goal;
  return Math.hypot(goal.x - feet.x, goal.y - feet.y) <= (mode === 'note' ? 57 : 36);
}
