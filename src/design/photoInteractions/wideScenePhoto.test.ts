import { describe, expect, it } from 'vitest';
import { centerPhotoMarkerOnWideCanvas, centerPhotoPositionOnWideCanvas, fullScenePhoto, fullSceneStoryMarkPosition, mapHotspotsToFullScene, shouldFadeWidePhotoEdges, wideScenePhoto } from './wideScenePhoto';

describe('wide scene photo source-coordinate mapping', () => {
  it('keeps a source marker centered inside the 75% original-photo region', () => {
    const mapped = centerPhotoMarkerOnWideCanvas({ id: 'mark', label: '线索', x: .4, y: .6, region: { width: .2, height: .1 }, onActivate: () => {} });
    expect(mapped.x).toBeCloseTo(.425);
    expect(mapped.y).toBe(.6);
    expect(mapped.region?.width).toBeCloseTo(.15);
    expect(mapped.region?.height).toBe(.1);
  });

  it('maps Act 1 percentages into the centered original without changing vertical coordinates', () => {
    expect(centerPhotoPositionOnWideCanvas({ x: 20, y: 30, width: 10, height: 8 })).toEqual({ x: 27.5, y: 30, width: 7.5, height: 8 });
  });

  it('fades only reviewed margins without evidence', () => {
    expect(shouldFadeWidePhotoEdges('IMG_A3_T03_001')).toBe(true);
    expect(shouldFadeWidePhotoEdges('IMG_A3_SIGN_FULL_001')).toBe(false);
    expect(shouldFadeWidePhotoEdges('IMG_A3_BOARD_FULL_001')).toBe(false);
  });

  it('disables known seam-damaged expansions unless a reviewed full-scene replacement is available', () => {
    expect(wideScenePhoto('IMG_A1_G_001')).toBeUndefined();
    expect(wideScenePhoto('IMG_A3_T04_002')).toBeUndefined();
    expect(fullScenePhoto('IMG_A3_T03_005')).toBeTruthy();
    expect(fullScenePhoto('IMG_A3_T03_001')).toBeTruthy();
    expect(fullScenePhoto('IMG_A1_G_001')).toBeTruthy();
    expect(fullScenePhoto('IMG_A1_G_002')).toBeTruthy();
    expect(fullScenePhoto('IMG_A3_T01_005')).toBeTruthy();
    expect(wideScenePhoto('IMG_A3_T01_005')).toBeUndefined();
    const newlyReviewed = ['IMG_A3_T00_001', 'IMG_A3_T00_002', 'IMG_A3_T00_003', 'IMG_A3_T00_004', 'IMG_A3_T00_006', 'IMG_A3_T00_007', 'IMG_A3_T00_008', 'IMG_A3_T00_009', 'IMG_A3_T01_001', 'IMG_A3_T01_002', 'IMG_A3_T01_004', 'IMG_A3_T01_006', 'IMG_A3_T02_001', 'IMG_A3_T02_002', 'IMG_A3_T02_003', 'IMG_A3_T02_005', 'IMG_A3_T02_006'];
    for (const assetId of newlyReviewed) {
      expect(wideScenePhoto(assetId), `${assetId} must not show the seam-damaged expansion`).toBeUndefined();
      expect(fullScenePhoto(assetId), `${assetId} must resolve its approved full-scene replacement`).toBeTruthy();
    }
    expect(wideScenePhoto('IMG_A3_BOARD_FULL_001')).toBeUndefined();
    expect(wideScenePhoto('IMG_A3_SIGN_FULL_001')).toBeUndefined();
    for (const assetId of ['IMG_A1_G_001', 'IMG_A1_G_002', 'IMG_A1_G_003', 'IMG_A1_H_001', 'IMG_A1_I_001', 'IMG_A3_T03_001', 'IMG_A3_T03_005', 'IMG_A3_T03_006', 'IMG_A3_T04_001', 'IMG_A3_T04_002', 'IMG_A3_T04_006', 'IMG_A3_T05_001', 'IMG_A3_T05_002', 'IMG_A3_T05_003']) {
      expect(fullScenePhoto(assetId), assetId).toBeTruthy();
    }
    for (const assetId of ['IMG_A3_T00_011', 'IMG_A3_T00_012', 'IMG_A3_T05_006', 'IMG_A3_T06_002', 'IMG_A3_T06_005', 'IMG_A3_T06_008', 'IMG_A3_T07_001', 'IMG_A3_T07_002', 'IMG_A3_T07_003', 'IMG_A3_T07_004', 'IMG_A3_T07_008']) {
      expect(fullScenePhoto(assetId)).toBeTruthy();
    }
  });

  it('maps clue hotspots to reviewed full-scene positions', () => {
    const [mapped] = mapHotspotsToFullScene('IMG_A3_T05_003', [{ id: 'CLUE_A3_T05_DESK', label: '桌子', x: .595, y: .66, region: { width: .1, height: .1 }, onActivate: () => {} }]);
    expect(mapped.x).toBe(.59);
    expect(mapped.y).toBe(.62);
    expect(mapped.region).toEqual({ width: .42, height: .46 });
  });

  it('maps Act 1 trail and shrine hotspots individually, retaining exact story text overlays', () => {
    const trailhead = mapHotspotsToFullScene('IMG_A1_G_001', ['HOTSPOT_A1_G_001', 'HOTSPOT_A1_G_002', 'HOTSPOT_A1_G_003'].map((id) => ({ id, label: id, x: 0, y: 0, region: { width: .1, height: .1 }, onActivate: () => {} })));
    expect(trailhead.map(({ x, y, region }) => [x, y, region])).toEqual([
      [.37, .33, { width: .28, height: .18 }],
      [.14, .84, { width: .22, height: .24 }],
      [.42, .88, { width: .24, height: .14 }],
    ]);
    const secondary = [
      ['IMG_A3_T00_011', 'CLUE_A3_T00_OLD_ROAD', .37, .58], ['IMG_A3_T00_012', 'CLUE_A3_T00_GATE_REACHED', .52, .55],
      ['IMG_A3_T05_006', 'CLUE_A3_T05_KITCHEN_DIRECTION', .5, .47], ['IMG_A3_T06_002', 'CLUE_A3_T06_ROOM', .5, .52],
      ['IMG_A3_T06_005', 'CLUE_A3_T06_HOOKS', .25, .34], ['IMG_A3_T06_008', 'CLUE_A3_T06_TEMPLE_COMPARE', .53, .43],
      ['IMG_A3_T07_001', 'CLUE_A3_T07_UPSTAIRS', .53, .52], ['IMG_A3_T07_002', 'CLUE_A3_T07_CORNER', .22, .45],
      ['IMG_A3_T07_003', 'CLUE_A3_T07_STANDING_HYDRANT', .77, .61], ['IMG_A3_T07_004', 'CLUE_A3_T07_XIAOYUE_MEMORY', .5, .72],
      ['IMG_A3_T07_008', 'CLUE_A3_T07_EXIT_ROUTE', .56, .62],
    ] as const;
    for (const [assetId, markerId, x, y] of secondary) {
      const [mapped] = mapHotspotsToFullScene(assetId, [{ id: markerId, label: markerId, x: .5, y: .5, region: { width: .1, height: .1 }, onActivate: () => {} }]);
      expect(mapped.x).toBe(x);
      expect(mapped.y).toBe(y);
      expect(mapped.region).not.toEqual({ width: .1, height: .1 });
    }
    const fence = mapHotspotsToFullScene('IMG_A3_T01_005', [{ id: 'CLUE_A3_T01_INNER_FENCE', label: '内围栏', x: .52, y: .62, region: { width: .52, height: .38 }, onActivate: () => {} }]);
    expect(fence[0]).toMatchObject({ x: .8, y: .62, region: { width: .24, height: .34 } });
    for (const [assetId, markerId] of [
      ['IMG_A3_T03_001', 'CLUE_A3_T03_CORRIDOR'], ['IMG_A3_T04_001', 'CLUE_A3_T04_SIGN'],
      ['IMG_A3_T04_002', 'CLUE_A3_T04_EMPTY_ROOM'], ['IMG_A3_T05_001', 'CLUE_A3_T05_ENTRY'],
      ['IMG_A3_T05_002', 'CLUE_A3_T05_EMPTY_EQUIPMENT'],
    ]) {
      const [mapped] = mapHotspotsToFullScene(assetId, [{ id: markerId, label: markerId, x: .5, y: .5, region: { width: .1, height: .1 }, onActivate: () => {} }]);
      expect(mapped.region?.width, assetId).toBeGreaterThan(.1);
    }
    const calibrated = [
      ['IMG_A3_T00_001', 'CLUE_A3_T00_DEPART', .52, .53],
      ['IMG_A3_T00_002', 'CLUE_A3_T00_SUPPLIES', .62, .62],
      ['IMG_A3_T00_003', 'CLUE_A3_T00_APPROACH', .5, .54],
      ['IMG_A3_T00_004', 'CLUE_A3_T00_CABLE', .5, .72],
      ['IMG_A3_T00_006', 'CLUE_A3_T00_CAVE_SHELTER', .42, .55],
      ['IMG_A3_T00_007', 'CLUE_A3_T00_CAVE_TALK', .68, .57],
      ['IMG_A3_T00_008', 'CLUE_A3_T00_TEMPLE_REVISIT', .52, .68],
      ['IMG_A3_T00_009', 'CLUE_A3_T00_WATER_ODDITY', .65, .59],
      ['IMG_A3_T01_001', 'CLUE_A3_T01_GATE_VIEW', .53, .52],
      ['IMG_A3_T01_002', 'CLUE_A3_T01_PILLAR_CLOSE', .59, .31],
      ['IMG_A3_T01_004', 'CLUE_A3_T01_GATE_ENTERED', .52, .5],
      ['IMG_A3_T02_001', 'CLUE_A3_T02_CORRIDOR', .2, .5],
      ['IMG_A3_T02_002', 'CLUE_A3_T02_CLASSROOM_DOOR', .2, .5],
      ['IMG_A3_T02_003', 'CLUE_A3_T02_BLACKBOARD', .55, .36],
      ['IMG_A3_T02_005', 'CLUE_A3_T02_SLOGAN_SPEAKER', .57, .31],
      ['IMG_A3_T02_006', 'CLUE_A3_T02_CORRIDOR_TURN', .76, .5],
    ] as const;
    for (const [assetId, markerId, x, y] of calibrated) {
      const [mapped] = mapHotspotsToFullScene(assetId, [{ id: markerId, label: markerId, x: .5, y: .5, region: { width: .1, height: .1 }, onActivate: () => {} }]);
      expect(mapped).toMatchObject({ x, y });
    }
    const [breaker, entrance] = mapHotspotsToFullScene('IMG_A3_T01_006', [
      { id: 'CLUE_A3_T01_BREAKER_OPTIONAL', label: '电箱', x: .5, y: .5, region: { width: .1, height: .1 }, onActivate: () => {} },
      { id: 'CLUE_A3_T01_MAIN_BUILDING', label: '门口', x: .5, y: .5, region: { width: .1, height: .1 }, onActivate: () => {} },
    ]);
    expect(breaker).toMatchObject({ x: .73, y: .45, region: { width: .1 } });
    expect(entrance).toMatchObject({ x: .61, y: .43, region: { width: .12 } });
    expect(entrance.x + (entrance.region!.width / 2)).toBeLessThan(breaker.x - (breaker.region!.width / 2));
    const markers = ['HOTSPOT_A1_G_004', 'HOTSPOT_A1_G_005'].map((id) => ({ id, label: id, x: .2, y: .6, region: { width: .1, height: .1 }, onActivate: () => {} }));
    const mapped = mapHotspotsToFullScene('IMG_A1_G_002', markers);
    expect(mapped.map(({ x, y }) => [x, y])).toEqual([[.22, .8], [.73, .55]]);
    expect(fullSceneStoryMarkPosition('IMG_A1_H_001', 'HOTSPOT_A1_H_014')).toEqual({ x: .61, y: .58 });
    const shrineMarkers = ['HOTSPOT_A1_I_001', 'HOTSPOT_A1_I_002', 'HOTSPOT_A1_I_003', 'HOTSPOT_A1_I_004', 'HOTSPOT_A1_I_005']
      .map((id) => ({ id, label: id, x: 0, y: 0, region: { width: .1, height: .1 }, onActivate: () => {} }));
    const shrineMapped = mapHotspotsToFullScene('IMG_A1_I_001', shrineMarkers);
    expect(shrineMapped.map(({ x, y }) => [x, y])).toEqual([[.62, .45], [.43, .56], [.53, .76], [.5, .19], [.27, .67]]);
    expect(fullSceneStoryMarkPosition('IMG_A1_I_001', 'HOTSPOT_A1_I_005')).toEqual({ x: .27, y: .67 });
    expect(shrineMapped[4].region).toEqual({ width: .18, height: .35 });
  });
});
