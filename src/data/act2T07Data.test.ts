import { describe, expect, it } from 'vitest';
import flagsDocument from '../../data/flags.json';
import notesDocument from '../../data/notes.json';
import { ACT2_T07_FRAME_IDS, ACT2_T07_MATERIAL_IDS, ACT2_T07_SEGMENT_IDS, act2T07, act2T06RecapPages, comparisonReferenceForFrame, formatClock, restoreT07CaptureTime, isFrameCapturableAt, keyFrameAt, keyFrameById, segmentAt, validateAct2T07Data, visualFrameAt, resolveT07MismatchNote } from './act2T07Data';

const flags = (flagsDocument as { items: { id: string; defaultValue: boolean }[] }).items;
const notes = (notesDocument as { items: { id: string }[] }).items;

describe('T07 promotion data', () => {
  it('keeps frozen IDs, schema and registrations valid', () => {
    expect(() => validateAct2T07Data()).not.toThrow();
    expect(act2T07.schemaVersion).toBe(1);
    expect(act2T07.record.phase).toBe('A2_T07');
    for (const flagId of ['FLAG_A2_PROMO_VIDEO_FOUND', 'FLAG_A2_PROMO_VIDEO_WATCHED', 'FLAG_A2_PROMO_PHOTO_SS_FOUND', 'FLAG_A2_TEMPLE_FRAME_FOUND', 'FLAG_A2_QIMING_LOCATION_INFERRED', 'FLAG_A2_SECOND_TRIP_PLANNED', 'FLAG_A2_COMPLETE']) {
      expect(flags.some((flag) => flag.id === flagId && flag.defaultValue === false)).toBe(true);
    }
    for (const noteId of ['NOTE_A2_T07_001', 'NOTE_A2_T07_002', 'NOTE_A2_T07_003', 'NOTE_A2_T07_004']) expect(notes.some((note) => note.id === noteId)).toBe(true);
    // 旧拟名不得出现在 T07 数据中。
    expect(JSON.stringify(act2T07).includes('FLAG_A2_VIDEO_SS_FOUND')).toBe(false);
  });

  it('places the double S in the group photo corner and the temple in the video', () => {
    const photo = act2T07.materials.find((material) => material.id === act2T07.photoMaterialId)!;
    expect(photo.xiaoyueLine).toContain('右下角');
    expect(JSON.stringify(act2T07.materials)).toContain('双 S');
    const frame = keyFrameById.get('FRAME_A2_T07_001')!;
    expect(frame.segmentId).toBe('SEG_A2_T07_003');
    expect(act2T07.comparison.exteriorImageId).toBe('IMG_A1_I_001');
    expect(JSON.stringify(act2T07.comparison)).not.toContain('IMG_A1_I_004');
  });

  it('derives playback position, capture windows and clock text from data only', () => {
    expect(ACT2_T07_MATERIAL_IDS).toEqual(['MATERIAL_A2_T07_PHOTO', 'MATERIAL_A2_T07_VIDEO']);
    expect(ACT2_T07_SEGMENT_IDS).toHaveLength(4);
    expect(ACT2_T07_FRAME_IDS).toEqual(['FRAME_A2_T07_001', 'FRAME_A2_T07_002', 'FRAME_A2_T07_003', 'FRAME_A2_T07_004', 'FRAME_A2_T07_005']);
    expect(segmentAt(0)?.id).toBe('SEG_A2_T07_001');
    expect(segmentAt(9000)?.id).toBe('SEG_A2_T07_003');
    expect(keyFrameAt(13000)?.id).toBe('FRAME_A2_T07_003');
    expect(keyFrameAt(9000)?.id).toBe('FRAME_A2_T07_001');
    expect(visualFrameAt(0)?.imageId).toBe('IMG_A2_T07_003');
    expect(visualFrameAt(5000)?.imageId).toBe('IMG_A2_T07_TRAIL_WALK_001');
    expect(visualFrameAt(9000)?.imageId).toBe('IMG_A2_T07_005');
    expect(visualFrameAt(12000)?.imageId).toBe('IMG_A2_T07_008');
    expect(visualFrameAt(13000)?.imageId).toBe('IMG_A2_T07_003');
    expect(isFrameCapturableAt('FRAME_A2_T07_001', 8800)).toBe(true);
    expect(isFrameCapturableAt('FRAME_A2_T07_001', 11801)).toBe(false);
    expect(isFrameCapturableAt('FRAME_A2_T07_002', 9000)).toBe(false);
    expect(isFrameCapturableAt('FRAME_A2_T07_002', 5000)).toBe(true);
    expect(formatClock(7000)).toBe('00:07');
    expect(keyFrameAt(0)?.id).toBe('FRAME_A2_T07_004');
    expect(keyFrameAt(11800)?.id).toBe('FRAME_A2_T07_001');
    expect(keyFrameAt(act2T07.video.durationMs)?.id).toBe('FRAME_A2_T07_003');
    expect(restoreT07CaptureTime('FRAME_A2_T07_001', 7000)).toBe(9133);
    expect(restoreT07CaptureTime('FRAME_A2_T07_001', 9000)).toBe(9000);
    // 关键画面短暂但容错，窗口不窄于 1 秒。
    const frame = keyFrameById.get('FRAME_A2_T07_001')!;
    expect(frame.endMs - frame.startMs).toBeGreaterThanOrEqual(1000);
  });

  it('uses a separate trail image for walking and preserves the turn evidence window', () => {
    const walk = act2T07.video.segments.find((segment) => segment.id === 'SEG_A2_T07_002');
    const turn = act2T07.video.segments.find((segment) => segment.id === 'SEG_A2_T07_003');
    const walkingFrame = act2T07.video.keyFrames.find((frame) => frame.id === 'FRAME_A2_T07_002');
    expect(walk?.imageId).toBe('IMG_A2_T07_TRAIL_WALK_001');
    expect(turn?.imageId).toBe('IMG_A2_T07_004');
    expect(walkingFrame).toMatchObject({ imageId: 'IMG_A2_T07_TRAIL_WALK_001', zoomImageId: 'IMG_A2_T07_TRAIL_WALK_001', startMs: 4000, endMs: 8799, supportsExteriorMatch: false, frameKind: 'trail', muteLabel: '树林·环境相似，需核对庙轮廓' });
    expect(keyFrameAt(8800)?.id).toBe('FRAME_A2_T07_001');
    expect(visualFrameAt(6500)?.imageId).toBe('IMG_A2_T07_TRAIL_WALK_001');
    expect(visualFrameAt(8800)?.imageId).toBe('IMG_A2_T07_005');
  });

  it('reuses existing T06 pages as read-only recap without new progress', () => {
    expect(act2T06RecapPages.length).toBeGreaterThan(0);
    for (const page of act2T06RecapPages) expect(page.id.startsWith('PAGE_A2_T06_')).toBe(true);
  });

  it('resolves typed mismatch notes by frame kind without changing matchFeatureId', () => {
    expect(act2T07.comparison.matchFeatureId).toBe('square-opening');
    const trail = keyFrameById.get('FRAME_A2_T07_002')!;
    const interview = keyFrameById.get('FRAME_A2_T07_003')!;
    const temple = keyFrameById.get('FRAME_A2_T07_001')!;
    expect(resolveT07MismatchNote(trail, 'square-opening')).toBe(act2T07.comparison.mismatchNotesByKind.trail);
    expect(resolveT07MismatchNote(interview, 'square-opening')).toBe(act2T07.comparison.mismatchNotesByKind.interview);
    expect(resolveT07MismatchNote(temple, 'mountain-road')).toBe(act2T07.comparison.mismatchNotesByKind.templeRoad);
    expect(resolveT07MismatchNote(temple, 'interview-background')).toBe(act2T07.comparison.mismatchNotesByKind.templeOther);
    expect(resolveT07MismatchNote(trail, 'square-opening')).toContain('树林很相似');
    expect(resolveT07MismatchNote(trail, 'square-opening')).toContain('继续核对视频中的庙轮廓');
  });

  it('selects the forest reference only for trail frames and keeps the temple reference for temple and interview', () => {
    const trail = comparisonReferenceForFrame(keyFrameById.get('FRAME_A2_T07_002'));
    const temple = comparisonReferenceForFrame(keyFrameById.get('FRAME_A2_T07_001'));
    const interview = comparisonReferenceForFrame(keyFrameById.get('FRAME_A2_T07_003'));
    expect(trail).toEqual(act2T07.comparison.trailReference);
    expect(trail).toMatchObject({ imageId: 'IMG_A2_T07_TRAIL_REFERENCE_001', caption: '第一次徒步拍下的树林照片' });
    expect(temple.imageId).toBe('IMG_A1_I_001');
    expect(interview.imageId).toBe('IMG_A1_I_001');
    expect(act2T07.comparison.guide.steps).toHaveLength(3);
  });
});
