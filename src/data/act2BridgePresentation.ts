/** Bridge elder targets in the complete 1448 × 1086 photo plane. */
export interface BridgeImageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BridgeElderTarget {
  elderId: string;
  rect: BridgeImageRect;
}

const rectFromPixels = (x: number, y: number, right: number, bottom: number): BridgeImageRect => ({
  x: x / 1448,
  y: y / 1086,
  width: (right - x) / 1448,
  height: (bottom - y) / 1086,
});

/**
 * Target each person's distinct head and upper body in IMG_A2_T02_001.jpg.
 * The gaps keep the click targets separate where their silhouettes overlap.
 */
export const ACT2_BRIDGE_ELDER_TARGETS: readonly BridgeElderTarget[] = [
  { elderId: 'ELDER_A2_T02_001', rect: rectFromPixels(244, 490, 418, 800) },
  { elderId: 'ELDER_A2_T02_002', rect: rectFromPixels(425, 492, 575, 688) },
  { elderId: 'ELDER_A2_T02_003', rect: rectFromPixels(583, 558, 758, 914) },
  { elderId: 'ELDER_A2_T02_004', rect: rectFromPixels(775, 468, 994, 753) },
];

export const bridgeRectToPercentStyle = (rect: BridgeImageRect) => {
  const percent = (value: number) => `${Number((value * 100).toFixed(5))}%`;
  return {
    left: percent(rect.x),
    top: percent(rect.y),
    width: percent(rect.width),
    height: percent(rect.height),
  };
};

export function validateBridgeElderTargets(targets: readonly BridgeElderTarget[] = ACT2_BRIDGE_ELDER_TARGETS): void {
  if (targets.length !== 4 || new Set(targets.map(({ elderId }) => elderId)).size !== 4) {
    throw new Error('桥头人物热点必须各自对应四位老人。');
  }
  for (const [index, { elderId, rect }] of targets.entries()) {
    if (!elderId.startsWith('ELDER_A2_T02_')) throw new Error(`桥头人物热点 ID 无效：${elderId}`);
    const { x, y, width, height } = rect;
    if (![x, y, width, height].every(Number.isFinite) || x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > 1 || y + height > 1) {
      throw new Error(`桥头人物热点超出完整图像平面：${elderId}`);
    }
    const overlap = targets.slice(0, index).find(({ rect: other }) => (
      x < other.x + other.width && other.x < x + width
      && y < other.y + other.height && other.y < y + height
    ));
    if (overlap) throw new Error(`桥头人物热点不得重叠：${elderId}、${overlap.elderId}`);
  }
}

validateBridgeElderTargets();
