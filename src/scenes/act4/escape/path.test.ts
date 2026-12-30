import { describe, expect, it } from 'vitest';
import { followRoute, onFloor, route } from '../../act3/walk/floor';
import { nearGoal, paths } from './path';

describe('小 A 的最后一段路', () => {
  for (const mode of ['note', 'door'] as const) {
    it(mode + ' requires movement and has a reachable target within the floor', () => {
      const { floor, start, goal } = paths[mode];
      expect(nearGoal(mode, start)).toBe(false);
      expect(onFloor(floor, goal)).toEqual(goal);
      const path = route(floor, start, goal);
      let feet = start;
      for (let i = 0; path.length && i < 600; i++) {
        feet = followRoute(floor, feet, path, 1 / 60);
        expect(onFloor(floor, feet)).toEqual(feet);
      }
      expect(nearGoal(mode, feet)).toBe(true);
    });
  }
});
