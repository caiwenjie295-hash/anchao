import { act3RequiredClueIds } from '../../../data/act3Data';
import type { Point, Room } from './floor';

export type Visit = 'T02' | 'T07';
export const rooms = {
  hall: { name: '一层长走廊', photo: 'IMG_A3_T02_001', start: { x: 492, y: 884 }, companion: { x: 622, y: 850 }, watch: { x: 568, y: 692 } },
  classroom: { name: '高一（三）班', photo: 'IMG_A3_T02_002', start: { x: 702, y: 852 }, companion: { x: 555, y: 834 }, watch: { x: 535, y: 715 } },
  corner: { name: '走廊拐角', photo: 'IMG_A3_T02_006', start: { x: 470, y: 902 }, companion: { x: 572, y: 846 }, watch: { x: 413, y: 738 } },
};

export type Spot = Point & { label: string; radius: number; action: Room | 'exit' | 'low' | number };
export function spots(room: Room, stage: Visit, found: string[], low: boolean): Spot[] {
  const list: Spot[] = [];
  const add = (action: Spot['action'], label: string, x: number, y: number, radius: number) =>
    list.push({ action, label, x, y, radius });
  const first = stage === 'T02';
  if (room === 'hall') {
    add('classroom', '走进教室', 301, 896, 115);
    add('corner', '前往走廊拐角', 510, 552, 65);
    if (first) {
      add(1, '观察走廊', 585, 688, 76);
      add(2, '看门上的班牌', 392, 786, 73);
    } else add(1, '回望楼梯', 598, 724, 64);
  } else if (room === 'classroom') {
    add('hall', '回走廊', 711, 952, 92);
    if (first) {
      add(3, '查看黑板', 639, 715, 101);
      add(5, '查看标语与喇叭', 843, 721, 104);
    }
  } else {
    add('hall', '沿走廊折返', 331, 938, 105);
    if (first) {
      add('exit', '右转进入禁闭区', 900, 849, 116);
      add(6, '望向过道', 421, 731, 74);
    } else {
      add(2, '看向拐角的窗户', 462, 794, 52);
      add(3, '看看消防栓正面', 788, 882, 72);
      if (act3RequiredClueIds(stage).every(id => found.includes(id))) add(8, '查看离开的路', 511, 926, 64);
      const order = act3RequiredClueIds(stage);
      const next = order.findIndex(id => !found.includes(id));
      add(4, next === 0 ? '和小月说话' : '重听小月的回忆', 552, 843, 95);
      if (next === 0) add(3, '看看消防栓', 681, 835, 85);
      if (next === 1) add(low ? 5 : 'low', low ? '查看缝隙' : '观察消防栓', 681, 835, 102);
      if (next === 2) add(6, '取出包裹', 681, 835, 102);
      if (next === 3) add(7, '翻看扉页', 681, 835, 140);
      if (next === -1) add('exit', '与小月离开旧址', 421, 731, 80);
    }
  }
  return list;
}

export function nearest<T extends Point & { radius: number }>(p: Point, choices: T[]) {
  let best: T | undefined;
  let distance = Infinity;
  for (const spot of choices) {
    const d = Math.hypot(p.x - spot.x, (p.y - spot.y) * 1.16);
    if (d <= spot.radius && d < distance) {
      distance = d;
      best = spot;
    }
  }
  return best;
}
