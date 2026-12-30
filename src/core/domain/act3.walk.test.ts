import { expect, it } from 'vitest';
import { createDefaultState } from '../defaultState';
import { StateManager } from '../stateManager';
import { EventBus } from '../eventBus';
import { hydrateState } from '../compatibility/saveMigration';
import { walkRoom } from './act3';
import { act3RequiredClueIds } from '../../data/act3Data';

import { act2T07 } from '../../data/act2T07Data';

function completedT06() {
  const state = createDefaultState();
  state.game.act = 2;
  state.game.phase = 'A2_T06';
  state.game.flags = {
    FLAG_A1_COMPLETE: true, FLAG_A1_SS_FOUND: true, FLAG_A2_TRANSFER_RULE_INFERRED: true,
    FLAG_A2_SCHOOL_ENTERED: true, FLAG_A2_SCHOOL_SS_FOUND: true, FLAG_A2_SS_MATCH_CONFIRMED: true,
    FLAG_A2_LEAVE_OF_ABSENCE_KNOWN: true, FLAG_A2_SCORE_CHANGE_KNOWN: true,
    FLAG_A2_QIMING_OFFICIAL_FOUND: true, FLAG_A2_QIMING_TESTIMONIALS_READ: true,
  };
  state.modules.act2Research.stage = 'qiming';
  state.modules.act2Research.school.visitedAreaIds = ['AREA_A2_T05_XIAOA_CLASSROOM', 'AREA_A2_T05_HONOR_ROLL', 'AREA_A2_T05_TEACHER_OFFICE'];
  state.modules.act2Research.school.inspectedHotspotIds = ['HOTSPOT_A2_T05_SCHOLAR_NOTE', 'HOTSPOT_A2_T05_RANKS', 'HOTSPOT_A2_T05_TEACHER'];
  state.modules.act2Research.school.selectedEvidenceIds = ['rank-record', 'teacher-account'];
  state.modules.act2Research.school.selectedInferenceId = 'bounded-timeline';
  state.modules.act2Research.school.symbolMatchConfirmed = true;
  state.modules.browser.visitedPageIds = ['PAGE_A2_T06_004', 'PAGE_A2_T06_006', 'PAGE_A2_T06_007', 'PAGE_A2_T06_008', 'PAGE_A2_T06_009'];
  const manager = new StateManager(undefined, state);
  manager.reviewAct2QimingCase('huang', ['PAGE_A2_T06_004', 'PAGE_A2_T06_008'], 'public-claims-and-followup-differ');
  manager.reviewAct2QimingCase('zhong', ['PAGE_A2_T06_004', 'PAGE_A2_T06_009'], 'public-claims-and-followup-differ');
  return manager.getState();
}

function completedT07() {
  const manager = new StateManager(undefined, completedT06());
  manager.enterAct2FinaleInvestigation();
  manager.viewAct2T07Material(act2T07.photoMaterialId);
  manager.confirmAct2T07PhotoSymbol();
  manager.viewAct2T07Material(act2T07.video.materialId);
  for (const id of act2T07.video.requiredSegmentIds) manager.markAct2T07SegmentPlayed(id);
  const frame = act2T07.video.keyFrames[0];
  manager.captureAct2T07Frame(frame.id, frame.startMs);
  manager.submitAct2T07Comparison(frame.id, 'square-opening');
  manager.inferAct2T07Location();
  manager.planAct2T07SecondTrip();
  manager.completeAct2T07Finale();
  expect(manager.getState().game.flags.FLAG_A2_COMPLETE).toBe(true);
  return manager.getState();
}

function start(stage: 'T02' | 'T07', lens = '001') {
  const initial = structuredClone(completedT07());
  initial.game.act = 3;
  initial.game.phase = stage === 'T02' ? 'A3_T02' : 'A3_T07';
  Object.assign(initial.game.flags, { FLAG_A2_COMPLETE: true, FLAG_A3_INNER_FENCE_PASSED: true, FLAG_A3_KITCHEN_EXITED: stage === 'T07' });
  const currentLensId = 'LENS_A3_' + stage + '_' + lens;
  Object.assign(initial.modules.act3, { stage, currentLensId, visitedLensIds: [currentLensId] });
  return new StateManager(new EventBus(), hydrateState(initial));
}

it('allows a stranded old corner save to backtrack and inspect in reverse order', () => {
  const m = start('T02', '006');
  expect(m.travelAct3('classroom')).toBe(false);
  expect(m.focusWalkLens('LENS_A3_T02_003')).toBe(false);
  expect(m.travelAct3('hall')).toBe(true);
  expect(m.travelAct3('classroom')).toBe(true);
  expect(m.getState().modules.act3.inspectedClueIds).toEqual([]);
  const [board, slogan] = act3RequiredClueIds('T02');
  expect(m.focusWalkLens('LENS_A3_T02_005')).toBe(true);
  m.inspectAct3Clue(slogan);
  m.confirmAct3Stage();
  m.advanceAct3Stage();
  expect(m.getState().modules.act3.stage).toBe('T02');
  expect(m.focusWalkLens('LENS_A3_T02_003')).toBe(true);
  m.inspectAct3Clue(board);
  expect(m.getState().modules.act3.stage).toBe('T02');
  m.travelAct3('hall');
  m.travelAct3('corner');
  m.confirmAct3Stage();
  m.advanceAct3Stage();
  expect(m.getState().modules.act3.stage).toBe('T03');
});

it('keeps the return classroom distinct from the hallway across hydration', () => {
  const m = start('T07');
  for (const room of ['classroom', 'hall', 'corner'] as const) {
    expect(m.travelAct3(room)).toBe(true);
    expect(walkRoom(hydrateState(m.getState()).modules.act3)).toBe(room);
  }
});

it('guards the memory, gap, pickup and initials before allowing exit', () => {
  const m = start('T07', '004');
  const clues = act3RequiredClueIds('T07');
  for (const [i, clue] of clues.entries()) {
    expect(m.focusWalkLens('LENS_A3_T07_00' + (i + 5))).toBe(false);
    expect(m.focusWalkLens('LENS_A3_T07_00' + (i + 4))).toBe(true);
    m.inspectAct3Clue(clue);
    m.inspectAct3Clue(clue);
    m.travelAct3('hall');
    m.travelAct3('corner');
  }
  expect(m.getState().modules.act3.inspectedClueIds).toEqual(clues);
  expect(m.focusWalkLens('LENS_A3_T07_008')).toBe(true);
  m.leaveAct3Stage();
  expect(m.travelAct3('hall')).toBe(false);
  expect(m.getState().game.flags.FLAG_A3_SITE_EXITED).toBe(true);
});

it('recovers an old exit photo with incomplete evidence without granting the book', () => {
  const m = start('T07', '008');
  expect(walkRoom(m.getState().modules.act3)).toBe('corner');
  expect(m.focusWalkLens('LENS_A3_T07_007')).toBe(false);
  expect(m.focusWalkLens('LENS_A3_T07_006')).toBe(false);
  m.leaveAct3Stage();
  expect(m.getState().game.flags.FLAG_A3_SITE_EXITED).not.toBe(true);
  expect(m.getState().game.flags.FLAG_A3_NOTEBOOK_FOUND).not.toBe(true);
  expect(m.focusWalkLens('LENS_A3_T07_004')).toBe(true);
  expect(m.getState().modules.act3.inspectedClueIds).toEqual([]);
});

it('never allows a room move to cross between visits', () => {
  const m = start('T02','006');
  expect(m.focusWalkLens('LENS_A3_T07_004')).toBe(false);
  expect(m.focusWalkLens('LENS_A3_T03_001')).toBe(false);
  expect(m.getState().modules.act3.currentLensId).toBe('LENS_A3_T02_006');
});
