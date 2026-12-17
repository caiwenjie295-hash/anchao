import { schoolHotspotById, type SchoolHotspot } from '../../../data/act2SchoolData';
import {
  ACT2_SCHOOL_AREA_IDS, ACT2_SCHOOL_HOTSPOT_IDS,
  type Act2SchoolEvidenceId, type Act2SchoolInferenceId, type AppState,
} from '../../types';
import { setFlag } from '../applications';
import { domainPlan, type DomainPlan } from '../plans';
import { domainChange, noDomainChange, type DomainTransition } from '../transitions';
import { announce, ensureFlag, ensureNote, patchResearch } from './research';

const evidenceSources: Record<Act2SchoolEvidenceId, {
  hotspot: SchoolHotspot['id'];
  flag: string;
  note: string;
}> = {
  'teacher-account': { hotspot: 'HOTSPOT_A2_T05_TEACHER', flag: 'FLAG_A2_LEAVE_OF_ABSENCE_KNOWN', note: 'NOTE_A2_T05_001' },
  'rank-record': { hotspot: 'HOTSPOT_A2_T05_RANKS', flag: 'FLAG_A2_SCORE_CHANGE_KNOWN', note: 'NOTE_A2_T05_002' },
  'qiming-thankyou': { hotspot: 'HOTSPOT_A2_T05_QIMING_TEXT', flag: 'FLAG_A2_QIMING_NAME_FOUND', note: 'NOTE_A2_T05_003' },
};

export function enterSchool(state: AppState): DomainTransition {
  const { game, modules } = state;
  if (modules.act2Research.stage !== 'tales' || game.flags.FLAG_A2_TRANSFER_RULE_INFERRED !== true || game.flags.FLAG_A2_SCHOOL_ENTERED === true) return noDomainChange(state);
  return domainChange(state, {
    ...state,
    game: { ...game, phase: 'A2_T05', flags: { ...game.flags, FLAG_A2_SCHOOL_ENTERED: true } },
    modules: { ...modules, act2Research: { ...modules.act2Research, stage: 'school' } },
  }, [
    { type: 'phase:changed', payload: { phase: 'A2_T05' } },
    { type: 'flag:changed', payload: { flagId: 'FLAG_A2_SCHOOL_ENTERED', value: true } },
    { type: 'act2:school-entered', payload: {} },
  ]);
}

export function visitSchoolArea(state: AppState, areaId: string): DomainPlan {
  const id = areaId.trim();
  const { stage, school } = state.modules.act2Research;
  if (stage !== 'school' || !ACT2_SCHOOL_AREA_IDS.some((area) => area === id) || school.visitedAreaIds.includes(id)) {
    return domainPlan();
  }
  return domainPlan([
    (current) => patchResearch(current, 'school', {
      visitedAreaIds: [...current.modules.act2Research.school.visitedAreaIds, id],
    }, [{ type: 'act2:school-area-visited', payload: { areaId: id } }]),
    ...(id === 'AREA_A2_T05_CORRIDOR' ? [ensureFlag('FLAG_A2_FIRE_HYDRANT_SEEN')] : []),
  ]);
}

export function inspectSchoolHotspot(state: AppState, hotspotId: string): DomainTransition {
  const requested = hotspotId.trim();
  const id = ACT2_SCHOOL_HOTSPOT_IDS.find((candidate) => candidate === requested);
  const { stage, school } = state.modules.act2Research;
  if (stage !== 'school' || !id || school.inspectedHotspotIds.includes(id)) return noDomainChange(state);
  const hotspot = schoolHotspotById.get(id);
  if (!hotspot || !school.visitedAreaIds.includes(hotspot.areaId)) return noDomainChange(state);
  return patchResearch(state, 'school', { inspectedHotspotIds: [...school.inspectedHotspotIds, id] }, [
    { type: 'act2:school-hotspot-inspected', payload: { hotspotId: id } },
  ]);
}

function recordEvidence(state: AppState, evidence: Act2SchoolEvidenceId): DomainPlan {
  const { stage, school } = state.modules.act2Research;
  const { hotspot, flag, note } = evidenceSources[evidence];
  if (stage !== 'school' || !school.inspectedHotspotIds.includes(hotspot) || state.game.flags[flag] === true) {
    return domainPlan();
  }
  return domainPlan([ensureFlag(flag), ensureNote(note)]);
}

export function acknowledgeTeacherAccount(state: AppState): DomainPlan {
  return recordEvidence(state, 'teacher-account');
}

export function readSchoolRanks(state: AppState): DomainPlan {
  return recordEvidence(state, 'rank-record');
}

export function readQimingTestimonial(state: AppState): DomainPlan {
  if (state.game.flags[evidenceSources['rank-record'].flag] !== true) return domainPlan();
  return recordEvidence(state, 'qiming-thankyou');
}

export function inspectSchoolNotebook(state: AppState): DomainTransition {
  if (state.modules.act2Research.stage !== 'school' || !state.modules.act2Research.school.inspectedHotspotIds.includes('HOTSPOT_A2_T05_SCHOLAR_NOTE') || state.game.flags.FLAG_A2_SCHOOL_SS_FOUND === true) return noDomainChange(state);
  return setFlag(state, 'FLAG_A2_SCHOOL_SS_FOUND', true);
}

export function confirmSchoolSymbolMatch(state: AppState): DomainTransition {
  const school = state.modules.act2Research.school;
  if (state.modules.act2Research.stage !== 'school' || state.game.flags.FLAG_A1_SS_FOUND !== true || state.game.flags.FLAG_A2_SCHOOL_SS_FOUND !== true
    || !school.inspectedHotspotIds.includes('HOTSPOT_A2_T05_SCHOLAR_NOTE') || school.symbolMatchConfirmed) return noDomainChange(state);
  return patchResearch(state, 'school', { symbolMatchConfirmed: true });
}

export function toggleSchoolEvidence(state: AppState, evidenceId: Act2SchoolEvidenceId): DomainTransition {
  if (state.modules.act2Research.stage !== 'school') return noDomainChange(state);
  if (state.game.flags[evidenceSources[evidenceId]?.flag] !== true) return noDomainChange(state);
  const selected = state.modules.act2Research.school.selectedEvidenceIds;
  const selectedEvidenceIds = selected.includes(evidenceId) ? selected.filter((id) => id !== evidenceId) : [...selected, evidenceId];
  return patchResearch(state, 'school', { selectedEvidenceIds });
}

export function selectSchoolInference(state: AppState, inferenceId: Act2SchoolInferenceId): DomainTransition {
  if (state.modules.act2Research.stage !== 'school' || !['bounded-timeline', 'qiming-caused-change'].includes(inferenceId)) return noDomainChange(state);
  return patchResearch(state, 'school', { selectedInferenceId: inferenceId });
}

export function confirmSchoolTimeline(state: AppState): DomainPlan {
  const school = state.modules.act2Research.school;
  if (state.modules.act2Research.stage !== 'school' || state.game.flags.FLAG_A2_SS_MATCH_CONFIRMED === true) return domainPlan();
  const supportedEvidence = school.selectedEvidenceIds.filter((id) => state.game.flags[evidenceSources[id]?.flag] === true);
  if (!school.symbolMatchConfirmed || supportedEvidence.length < 2 || school.selectedInferenceId !== 'bounded-timeline') return domainPlan();
  return domainPlan([
    ensureFlag('FLAG_A2_SS_MATCH_CONFIRMED'),
    ensureNote('NOTE_A2_T05_004'),
    announce({ type: 'act2:school-symbol-matched', payload: {} }),
  ]);
}
