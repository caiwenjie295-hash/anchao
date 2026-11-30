import { describe, expect, it } from 'vitest';
import { hotspotTintProximity } from './LiquidGlassCursor';

describe('liquid glass hotspot tint proximity', () => {
  it('warms gradually near a hotspot and returns to neutral when far away', () => {
    const target = [{ left: 250, right: 350, top: 150, bottom: 250 }];
    expect(hotspotTintProximity(300, 200, target, 200)).toBe(1);
    expect(hotspotTintProximity(200, 200, target, 200)).toBe(.75);
    expect(hotspotTintProximity(50, 200, target, 200)).toBe(0);
    expect(hotspotTintProximity(300, 200, [], 200)).toBe(0);
  });

  it('reaches full gold inside broad markers and follows transformed screen bounds', () => {
    const scaledAndPanned = [{ left: 610, right: 960, top: 280, bottom: 520 }];
    expect(hotspotTintProximity(615, 400, scaledAndPanned)).toBe(1);
    expect(hotspotTintProximity(600, 400, scaledAndPanned, 100)).toBe(.9);
    expect(hotspotTintProximity(500, 400, scaledAndPanned, 100)).toBe(0);
  });
});
