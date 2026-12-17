import { act2T07, isAct2T07MaterialId, isAct2T07SegmentId, keyFrameById } from '../../../data/act2T07Data';
import type { Act2T07State, AppState } from '../../types';
import { setFlag } from '../applications';
import { domainPlan, type DomainPlan } from '../plans';
import { domainChange, noDomainChange, type DomainTransition, type DomainEvent } from '../transitions';
import { announce, ensureFlag, ensureNote, patchResearch } from './research';

export function enterFinaleInvestigation(state: AppState): DomainTransition {
  if (state.modules.act2Research.stage !== 'qiming' || state.game.flags.FLAG_A2_OTHER_CASES_ABNORMAL !== true) return noDomainChange(state);
  return domainChange(state, { ...state, game: { ...state.game, phase: 'A2_T07' }, modules: { ...state.modules, act2Research: { ...state.modules.act2Research, stage: 'finale' } } }, [
    { type: 'phase:changed', payload: { phase: 'A2_T07' } }, { type: 'act2:t07-entered', payload: {} },
  ]);
}

export function viewT07Material(state: AppState, materialId: string): DomainPlan {
  const id = materialId.trim();
  if (state.modules.act2Research.stage !== 'finale' || !isAct2T07MaterialId(id)) return domainPlan();
  return domainPlan([
    (current) => current.modules.act2Research.t07.viewedMaterialIds.includes(id) ? noDomainChange(current)
      : patchResearch(current, 't07', { viewedMaterialIds: [...current.modules.act2Research.t07.viewedMaterialIds, id] }),
    (current) => id === act2T07.video.materialId && current.game.flags.FLAG_A2_PROMO_VIDEO_FOUND !== true ? setFlag(current, 'FLAG_A2_PROMO_VIDEO_FOUND', true) : noDomainChange(current),
    announce({ type: 'act2:t07-material-viewed', payload: { materialId: id } }),
  ]);
}

export function markT07SegmentPlayed(state: AppState, segmentId: string): DomainPlan {
  const id = segmentId.trim();
  if (state.modules.act2Research.stage !== 'finale' || state.game.flags.FLAG_A2_PROMO_VIDEO_FOUND !== true || !isAct2T07SegmentId(id)) return domainPlan();
  return domainPlan([
    (current) => current.modules.act2Research.t07.playedSegmentIds.includes(id) ? noDomainChange(current)
      : patchResearch(current, 't07', { playedSegmentIds: [...current.modules.act2Research.t07.playedSegmentIds, id] }),
    (current) => current.game.flags.FLAG_A2_PROMO_VIDEO_WATCHED === true || !act2T07.video.requiredSegmentIds.every((segmentId2) => current.modules.act2Research.t07.playedSegmentIds.includes(segmentId2))
      ? noDomainChange(current) : setFlag(current, 'FLAG_A2_PROMO_VIDEO_WATCHED', true),
  ]);
}

export function captureT07Frame(state: AppState, frameId: string, timeMs: number): DomainTransition {
  const id = frameId.trim();
  const frame = keyFrameById.get(id);
  if (state.modules.act2Research.stage !== 'finale' || !frame || state.game.flags.FLAG_A2_PROMO_VIDEO_FOUND !== true
    || !Number.isFinite(timeMs) || timeMs < frame.startMs || timeMs > frame.endMs || state.modules.act2Research.t07.capturedFrameIds.includes(id)) return noDomainChange(state);
  const t07 = state.modules.act2Research.t07;
  return patchResearch(state, 't07', {
    capturedFrameIds: [...t07.capturedFrameIds, id],
    capturedAtMsByFrameId: { ...t07.capturedAtMsByFrameId, [id]: Math.round(timeMs) },
  }, [{ type: 'act2:t07-frame-captured', payload: { frameId: id } }]);
}

export type T07ComparisonResult =
  | 'recorded' | 'already-recorded' | 'invalid-frame' | 'invalid-feature' | 'insufficient-evidence' | 'wrong-stage';

function comparisonProblem(state: AppState, id: string, featureId: string): Exclude<T07ComparisonResult, 'recorded'> | null {
  const { stage, t07 } = state.modules.act2Research;
  const frame = keyFrameById.get(id);
  if (stage !== 'finale') return 'wrong-stage';
  if (!frame || !t07.capturedFrameIds.includes(id)) return 'invalid-frame';
  if (!act2T07.comparison.featureOptions.some((option) => option.id === featureId)) return 'invalid-feature';
  if (!frame.supportsExteriorMatch || featureId !== act2T07.comparison.matchFeatureId) return 'insufficient-evidence';
  return t07.comparedFrameIds.includes(id) ? 'already-recorded' : null;
}

function withComparison(t07: Act2T07State, id: string, featureId: string): Act2T07State {
  return {
    ...t07,
    comparedFrameIds: [...t07.comparedFrameIds, id],
    comparisonFeatureIdByFrameId: { ...t07.comparisonFeatureIdByFrameId, [id]: featureId },
  };
}

/** Legacy two-step route. Confirmation is a separate action here. */
export function compareT07TempleFrame(state: AppState, frameId: string, featureId: string): DomainTransition<boolean> {
  const id = frameId.trim();
  if (comparisonProblem(state, id, featureId)) return noDomainChange(state, false);
  const { act2Research } = state.modules;
  const t07 = withComparison(act2Research.t07, id, featureId);
  return domainChange(state, {
    ...state,
    modules: { ...state.modules, act2Research: { ...act2Research, t07 } },
  }, [{ type: 'act2:t07-frame-compared', payload: { frameId: id } }], true);
}

export function submitT07Comparison(state: AppState, frameId: string, featureId: string): DomainTransition<T07ComparisonResult> {
  const id = frameId.trim();
  const problem = comparisonProblem(state, id, featureId);
  if (problem) return noDomainChange(state, problem);
  if (state.game.flags.FLAG_A2_TEMPLE_FRAME_FOUND === true) return noDomainChange(state, 'already-recorded');
  const { act2Research, notepad } = state.modules;
  const t07 = withComparison(act2Research.t07, id, featureId);
  const addedNote = !notepad.autoEntryIds.includes('NOTE_A2_T07_002');
  const autoEntryIds = addedNote ? [...notepad.autoEntryIds, 'NOTE_A2_T07_002'] : notepad.autoEntryIds;
  const next: AppState = {
    ...state,
    game: { ...state.game, flags: { ...state.game.flags, FLAG_A2_TEMPLE_FRAME_FOUND: true } },
    modules: { ...state.modules, act2Research: { ...act2Research, t07 }, notepad: { ...notepad, autoEntryIds } },
  };
  const events: DomainEvent[] = [
    { type: 'act2:t07-frame-compared', payload: { frameId: id } }, { type: 'act2:t07-temple-confirmed', payload: {} },
    { type: 'flag:changed', payload: { flagId: 'FLAG_A2_TEMPLE_FRAME_FOUND', value: true } },
  ];
  if (addedNote) events.push({ type: 'notepad:auto-entry-added', payload: { entryId: 'NOTE_A2_T07_002' } });
  return domainChange(state, next, events, 'recorded');
}

export function confirmT07TempleFrame(state: AppState): DomainPlan {
  if (state.modules.act2Research.stage !== 'finale' || !state.modules.act2Research.t07.comparedFrameIds.some((id) => keyFrameById.get(id)?.supportsExteriorMatch === true)
    || state.game.flags.FLAG_A2_TEMPLE_FRAME_FOUND === true) return domainPlan();
  return domainPlan([ensureFlag('FLAG_A2_TEMPLE_FRAME_FOUND'), ensureNote('NOTE_A2_T07_002'), announce({ type: 'act2:t07-temple-confirmed', payload: {} })]);
}

export function confirmT07PhotoSymbol(state: AppState): DomainPlan {
  if (state.modules.act2Research.stage !== 'finale' || !state.modules.act2Research.t07.viewedMaterialIds.includes(act2T07.photoMaterialId)
    || state.game.flags.FLAG_A2_PROMO_PHOTO_SS_FOUND === true) return domainPlan();
  return domainPlan([ensureFlag('FLAG_A2_PROMO_PHOTO_SS_FOUND'), ensureNote('NOTE_A2_T07_001')]);
}

export function inferT07Location(state: AppState): DomainPlan {
  if (state.modules.act2Research.stage !== 'finale' || state.game.flags.FLAG_A2_PROMO_PHOTO_SS_FOUND !== true
    || state.game.flags.FLAG_A2_TEMPLE_FRAME_FOUND !== true || state.game.flags.FLAG_A2_QIMING_LOCATION_INFERRED === true) return domainPlan();
  return domainPlan([ensureFlag('FLAG_A2_QIMING_LOCATION_INFERRED'), ensureNote('NOTE_A2_T07_003'), announce({ type: 'act2:t07-location-inferred', payload: {} })]);
}

export function planT07SecondTrip(state: AppState): DomainPlan {
  if (state.modules.act2Research.stage !== 'finale' || state.game.flags.FLAG_A2_QIMING_LOCATION_INFERRED !== true || state.game.flags.FLAG_A2_SECOND_TRIP_PLANNED === true) return domainPlan();
  return domainPlan([ensureFlag('FLAG_A2_SECOND_TRIP_PLANNED'), ensureNote('NOTE_A2_T07_004'), announce({ type: 'act2:t07-trip-planned', payload: {} })]);
}

export function completeT07Finale(state: AppState): DomainPlan {
  if (state.modules.act2Research.stage !== 'finale' || state.game.flags.FLAG_A2_SECOND_TRIP_PLANNED !== true || state.game.flags.FLAG_A2_COMPLETE === true) return domainPlan();
  return domainPlan([ensureFlag('FLAG_A2_COMPLETE'), announce({ type: 'act2:t07-complete', payload: {} })]);
}
