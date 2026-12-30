import type { Point } from './floor';
export type WalkSpot = Point & {
  label: string; radius: number; action: number | string;
  hotspot?: number; requires?: number[]; low?: boolean; hint?: string;
};
export type WalkLocation = {
  stage: 'T00' | 'T01' | 'T03' | 'T04' | 'T05' | 'T06';
  id: string; name: string; photo: string;
  start: Point; companion: Point; watch: Point;
  // Far to near, thousandths of uncropped scene: y, left, right, actor height.
  floor: [number, number, number, number][];
  spots: WalkSpot[]; hint: string; foreground?: string[]; car?: boolean; still?: boolean;
};
