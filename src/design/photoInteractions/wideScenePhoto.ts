import type { PhotoMarker } from '../../components/PhotoViewport';

const fullSceneFiles = import.meta.glob<string>('../../assets/ux-photo-full-20261115/*.webp', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});

// Full-frame replacements reviewed against their source scenes. Other seam-damaged
// photos deliberately fall back to the original until a trustworthy replacement exists.
const seamDamagedPhotoIds = new Set([
  'IMG_A1_G_001', 'IMG_A1_G_002', 'IMG_A1_G_003', 'IMG_A1_H_001', 'IMG_A1_I_001',
  'IMG_A3_T03_001', 'IMG_A3_T03_005', 'IMG_A3_T03_006',
  'IMG_A3_T04_001', 'IMG_A3_T04_002', 'IMG_A3_T04_006',
  'IMG_A3_T05_001', 'IMG_A3_T05_002', 'IMG_A3_T05_003', 'IMG_A3_T01_005',
  'IMG_A3_T00_004', 'IMG_A3_T01_001', 'IMG_A3_T01_002', 'IMG_A3_T01_004', 'IMG_A3_T01_006',
  'IMG_A3_T02_001', 'IMG_A3_T02_002', 'IMG_A3_T02_003', 'IMG_A3_T02_005', 'IMG_A3_T02_006',
  'IMG_A3_BOARD_FULL_001', 'IMG_A3_SIGN_FULL_001',
]);

const approvedFullScenePhotoIds = new Set([
  'IMG_A1_G_001', 'IMG_A1_G_002', 'IMG_A1_G_003', 'IMG_A1_H_001', 'IMG_A1_I_001',
  'IMG_A3_T03_001', 'IMG_A3_T03_005', 'IMG_A3_T03_006', 'IMG_A3_T04_001', 'IMG_A3_T04_002', 'IMG_A3_T04_006',
  'IMG_A3_T05_001', 'IMG_A3_T05_002', 'IMG_A3_T05_003', 'IMG_A3_T01_005',
  'IMG_A3_T00_011', 'IMG_A3_T00_012', 'IMG_A3_T05_006',
  'IMG_A3_T00_001', 'IMG_A3_T00_002', 'IMG_A3_T00_003',
  'IMG_A3_T00_006', 'IMG_A3_T00_007', 'IMG_A3_T00_008', 'IMG_A3_T00_009',
  'IMG_A3_T06_002', 'IMG_A3_T06_005', 'IMG_A3_T06_008',
  'IMG_A3_T07_001', 'IMG_A3_T07_002', 'IMG_A3_T07_003', 'IMG_A3_T07_004', 'IMG_A3_T07_008',
  'IMG_A3_T00_004', 'IMG_A3_T01_001', 'IMG_A3_T01_002', 'IMG_A3_T01_004', 'IMG_A3_T01_006',
  'IMG_A3_T02_001', 'IMG_A3_T02_002', 'IMG_A3_T02_003', 'IMG_A3_T02_005', 'IMG_A3_T02_006',
  'IMG_A3_T00_001', 'IMG_A3_T00_002', 'IMG_A3_T00_003', 'IMG_A3_T00_006', 'IMG_A3_T00_007', 'IMG_A3_T00_008', 'IMG_A3_T00_009',
]);

const edgeFadeSafePhotoIds = new Set([
  'IMG_A3_T03_001', 'IMG_A3_T04_001', 'IMG_A3_T04_006',
  'IMG_A3_T05_006', 'IMG_A3_T07_001', 'IMG_A3_T07_002', 'IMG_A3_T07_003', 'IMG_A3_T07_004',
]);

export function wideScenePhoto(assetId: string): string | undefined {
  // Every retained wide candidate currently has a known seam or evidence risk.
  // Keep the files for review, but do not eagerly include them in online/offline builds.
  if (seamDamagedPhotoIds.has(assetId)) return undefined;
  return undefined;
}

export function fullScenePhoto(assetId: string): string | undefined {
  if (!approvedFullScenePhotoIds.has(assetId)) return undefined;
  return fullSceneFiles[`../../assets/ux-photo-full-20261115/${assetId}.webp`];
}

/** Positions recalibrated by comparing each approved full-scene candidate to its original clue. */
export function mapHotspotsToFullScene<T extends PhotoMarker>(assetId: string, markers: T[]): T[] {
  const positions: Record<string, Record<string, { x: number; y: number; width: number; height: number }>> = {
    IMG_A3_T00_001: { CLUE_A3_T00_DEPART: { x: 0.52, y: 0.53, width: 0.46, height: 0.28 } },
    IMG_A3_T00_002: { CLUE_A3_T00_SUPPLIES: { x: 0.62, y: 0.62, width: 0.56, height: 0.54 } },
    IMG_A3_T00_003: { CLUE_A3_T00_APPROACH: { x: 0.5, y: 0.54, width: 0.34, height: 0.58 } },
    IMG_A3_T00_006: { CLUE_A3_T00_CAVE_SHELTER: { x: 0.42, y: 0.55, width: 0.54, height: 0.48 } },
    IMG_A3_T00_007: { CLUE_A3_T00_CAVE_TALK: { x: 0.68, y: 0.57, width: 0.28, height: 0.42 } },
    IMG_A3_T00_008: { CLUE_A3_T00_TEMPLE_REVISIT: { x: 0.52, y: 0.68, width: 0.26, height: 0.3 } },
    IMG_A3_T00_009: { CLUE_A3_T00_WATER_ODDITY: { x: 0.65, y: 0.59, width: 0.34, height: 0.38 } },
    IMG_A1_G_001: {
      HOTSPOT_A1_G_001: { x: 0.37, y: 0.33, width: 0.28, height: 0.18 },
      HOTSPOT_A1_G_002: { x: 0.14, y: 0.84, width: 0.22, height: 0.24 },
      HOTSPOT_A1_G_003: { x: 0.42, y: 0.88, width: 0.24, height: 0.14 },
    },
    IMG_A1_G_002: {
      HOTSPOT_A1_G_004: { x: 0.22, y: 0.8, width: 0.1, height: 0.12 },
      HOTSPOT_A1_G_005: { x: 0.73, y: 0.55, width: 0.31, height: 0.34 },
      HOTSPOT_A1_G_006: { x: 0.2, y: 0.67, width: 0.18, height: 0.13 },
    },
    IMG_A1_G_003: {
      HOTSPOT_A1_G_007: { x: 0.55, y: 0.82, width: 0.6, height: 0.22 },
      HOTSPOT_A1_G_008: { x: 0.35, y: 0.59, width: 0.22, height: 0.22 },
      HOTSPOT_A1_G_009: { x: 0.67, y: 0.43, width: 0.18, height: 0.24 },
    },
    IMG_A1_H_001: {
      HOTSPOT_A1_H_001: { x: 0.34, y: 0.34, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_002: { x: 0.43, y: 0.34, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_003: { x: 0.52, y: 0.34, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_004: { x: 0.61, y: 0.34, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_005: { x: 0.7, y: 0.34, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_006: { x: 0.34, y: 0.46, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_007: { x: 0.43, y: 0.46, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_008: { x: 0.52, y: 0.46, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_009: { x: 0.61, y: 0.46, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_010: { x: 0.7, y: 0.46, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_011: { x: 0.34, y: 0.58, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_012: { x: 0.43, y: 0.58, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_013: { x: 0.52, y: 0.58, width: 0.08, height: 0.08 },
      HOTSPOT_A1_H_014: { x: 0.61, y: 0.58, width: 0.08, height: 0.08 },
    },
    IMG_A1_I_001: {
      HOTSPOT_A1_I_001: { x: 0.62, y: 0.45, width: 0.13, height: 0.22 },
      HOTSPOT_A1_I_002: { x: 0.43, y: 0.56, width: 0.15, height: 0.13 },
      HOTSPOT_A1_I_003: { x: 0.53, y: 0.76, width: 0.2, height: 0.2 },
      HOTSPOT_A1_I_004: { x: 0.5, y: 0.19, width: 0.58, height: 0.29 },
      HOTSPOT_A1_I_005: { x: 0.27, y: 0.67, width: 0.18, height: 0.35 },
    },
    IMG_A3_T00_011: { CLUE_A3_T00_OLD_ROAD: { x: 0.37, y: 0.58, width: 0.48, height: 0.58 } },
    IMG_A3_T00_012: { CLUE_A3_T00_GATE_REACHED: { x: 0.52, y: 0.55, width: 0.5, height: 0.56 } },
    IMG_A3_T05_006: { CLUE_A3_T05_KITCHEN_DIRECTION: { x: 0.5, y: 0.47, width: 0.24, height: 0.32 } },
    IMG_A3_T06_002: { CLUE_A3_T06_ROOM: { x: 0.5, y: 0.52, width: 0.64, height: 0.62 } },
    IMG_A3_T06_005: { CLUE_A3_T06_HOOKS: { x: 0.25, y: 0.34, width: 0.4, height: 0.45 } },
    IMG_A3_T06_008: { CLUE_A3_T06_TEMPLE_COMPARE: { x: 0.53, y: 0.43, width: 0.28, height: 0.34 } },
    IMG_A3_T07_001: { CLUE_A3_T07_UPSTAIRS: { x: 0.53, y: 0.52, width: 0.42, height: 0.46 } },
    IMG_A3_T07_002: { CLUE_A3_T07_CORNER: { x: 0.22, y: 0.45, width: 0.18, height: 0.24 } },
    IMG_A3_T07_003: { CLUE_A3_T07_STANDING_HYDRANT: { x: 0.77, y: 0.61, width: 0.3, height: 0.45 } },
    IMG_A3_T07_004: { CLUE_A3_T07_XIAOYUE_MEMORY: { x: 0.5, y: 0.72, width: 0.34, height: 0.4 } },
    IMG_A3_T07_008: { CLUE_A3_T07_EXIT_ROUTE: { x: 0.56, y: 0.62, width: 0.34, height: 0.38 } },
    IMG_A3_T03_005: { CLUE_A3_T03_STAIRS: { x: 0.51, y: 0.66, width: 0.33, height: 0.36 } },
    IMG_A3_T03_006: { CLUE_A3_T03_DESCEND: { x: 0.53, y: 0.56, width: 0.38, height: 0.68 } },
    IMG_A3_T04_006: { CLUE_A3_T04_BROADCAST_DOOR: { x: 0.53, y: 0.46, width: 0.22, height: 0.32 } },
    IMG_A3_T05_003: { CLUE_A3_T05_DESK: { x: 0.59, y: 0.62, width: 0.42, height: 0.46 } },
    IMG_A3_T01_005: { CLUE_A3_T01_INNER_FENCE: { x: 0.8, y: 0.62, width: 0.24, height: 0.34 } },
    IMG_A3_T03_001: { CLUE_A3_T03_CORRIDOR: { x: 0.36, y: 0.53, width: 0.5, height: 0.56 } },
    IMG_A3_T04_001: { CLUE_A3_T04_SIGN: { x: 0.895, y: 0.22, width: 0.12, height: 0.2 } },
    IMG_A3_T04_002: { CLUE_A3_T04_EMPTY_ROOM: { x: 0.5, y: 0.52, width: 0.66, height: 0.64 } },
    IMG_A3_T05_001: { CLUE_A3_T05_ENTRY: { x: 0.54, y: 0.55, width: 0.54, height: 0.62 } },
    IMG_A3_T05_002: { CLUE_A3_T05_EMPTY_EQUIPMENT: { x: 0.54, y: 0.5, width: 0.64, height: 0.64 } },
    IMG_A3_T00_004: { CLUE_A3_T00_CABLE: { x: 0.5, y: 0.72, width: 0.5, height: 0.2 } },
    IMG_A3_T01_001: { CLUE_A3_T01_GATE_VIEW: { x: 0.53, y: 0.52, width: 0.7, height: 0.58 } },
    IMG_A3_T01_002: { CLUE_A3_T01_PILLAR_CLOSE: { x: 0.59, y: 0.31, width: 0.38, height: 0.5 } },
    IMG_A3_T01_004: { CLUE_A3_T01_GATE_ENTERED: { x: 0.52, y: 0.5, width: 0.28, height: 0.48 } },
    IMG_A3_T01_006: {
      CLUE_A3_T01_BREAKER_OPTIONAL: { x: 0.73, y: 0.45, width: 0.1, height: 0.18 },
      CLUE_A3_T01_MAIN_BUILDING: { x: 0.61, y: 0.43, width: 0.12, height: 0.34 },
    },
    IMG_A3_T02_001: { CLUE_A3_T02_CORRIDOR: { x: 0.2, y: 0.5, width: 0.36, height: 0.54 } },
    IMG_A3_T02_002: { CLUE_A3_T02_CLASSROOM_DOOR: { x: 0.2, y: 0.5, width: 0.28, height: 0.58 } },
    IMG_A3_T02_003: { CLUE_A3_T02_BLACKBOARD: { x: 0.55, y: 0.36, width: 0.46, height: 0.28 } },
    IMG_A3_T02_005: { CLUE_A3_T02_SLOGAN_SPEAKER: { x: 0.57, y: 0.31, width: 0.62, height: 0.42 } },
    IMG_A3_T02_006: { CLUE_A3_T02_CORRIDOR_TURN: { x: 0.76, y: 0.5, width: 0.42, height: 0.64 } },
  };
  const scenePositions = positions[assetId];
  if (!scenePositions) return markers;
  return markers.map((marker) => {
    const position = scenePositions[marker.id];
    return position ? { ...marker, x: position.x, y: position.y, region: { width: position.width, height: position.height } } : marker;
  });
}

export function fullSceneStoryMarkPosition(assetId: string, markerId: string): { x: number; y: number } | undefined {
  if (assetId === 'IMG_A1_H_001') {
    const index = Number(markerId.replace('HOTSPOT_A1_H_', '')) - 1;
    if (!Number.isInteger(index) || index < 0 || index > 13) return undefined;
    return { x: [0.34, 0.43, 0.52, 0.61, 0.7][index % 5], y: [0.34, 0.46, 0.58][Math.floor(index / 5)] };
  }
  if (assetId === 'IMG_A1_I_001' && markerId === 'HOTSPOT_A1_I_005') return { x: 0.27, y: 0.67 };
  return undefined;
}

export function shouldUseWideScenePhoto(options: { wideAvailable: boolean; wideFailed: boolean; originalFailed: boolean }): boolean {
  return options.wideAvailable && !options.wideFailed && !options.originalFailed;
}

/** A narrow 3% source-edge fade is allowed only on reviewed walls/corridors with no evidence at the margins. */
export function shouldFadeWidePhotoEdges(assetId: string): boolean {
  return edgeFadeSafePhotoIds.has(assetId);
}

/** Maps source-photo normalized positions into the centered 75% photo on a 16:9 canvas. */
export function centerPhotoMarkerOnWideCanvas<T extends PhotoMarker>(marker: T): T {
  return {
    ...marker,
    x: 0.125 + marker.x * 0.75,
    y: marker.y,
    ...(marker.region ? { region: { width: marker.region.width * 0.75, height: marker.region.height } } : {}),
  };
}

export function centerPhotoPositionOnWideCanvas(position: { x: number; y: number; width: number; height: number }) {
  return { x: 12.5 + position.x * 0.75, y: position.y, width: position.width * 0.75, height: position.height };
}
