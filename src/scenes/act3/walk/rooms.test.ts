import { expect, it } from 'vitest';
import { act3RequiredClueIds } from '../../../data/act3Data';
import { nearest, rooms, spots } from './rooms';
import { floors, onFloor, type Room } from './floor';

const order = act3RequiredClueIds('T07');
const hydrant = { x: 681, y: 835 };

it('reveals the gap only on the return, after hearing the memory and crouching', () => {
  expect(nearest(hydrant, spots('corner', 'T02', [], true))).toBeUndefined();
  expect(nearest(hydrant, spots('corner', 'T07', [], true))?.action).toBe(3);
  expect(nearest(hydrant, spots('corner', 'T07', order.slice(0,1), false))?.action).toBe('low');
  expect(nearest(hydrant, spots('corner', 'T07', order.slice(0,1), true))?.action).toBe(5);
  expect(nearest(hydrant, spots('corner', 'T07', order.slice(0,2), false))?.action).toBe(6);
  expect(nearest(hydrant, spots('corner', 'T07', order.slice(0,3), false))?.action).toBe(7);
  expect(nearest(hydrant, spots('corner', 'T07', order, false))).toBeUndefined();
});

it('keeps both possible first observations in range and remote objects dark', () => {
  const choices = spots('classroom', 'T02', [], false);
  expect(nearest(rooms.classroom.start, choices)).toBeUndefined();
  expect(nearest({x:598,y:728}, choices)?.action).toBe(3);
  expect(nearest({x:830,y:725}, choices)?.action).toBe(5);
});

it('keeps the closest point of every interaction reachable on the floor', () => {
  for (const room of Object.keys(rooms) as Room[]) {
    for (const stage of ['T02','T07'] as const) {
      for (let count = 0; count <= order.length; count++) {
        const choices = spots(room,stage,order.slice(0,count),true);
        for (const choice of choices) {
          expect(nearest(onFloor(floors[room],choice),choices)).toBe(choice);
        }
      }
    }
  }
});
