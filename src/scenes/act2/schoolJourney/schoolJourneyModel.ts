import type { AppState, Act2SchoolEvidenceId, Act2SchoolInferenceId } from '../../../core/types';

export type SchoolJourneyStep = 'memory' | 'teacher' | 'results' | 'notebook' | 'compare' | 'judgment' | 'complete';

export const SCHOOL_JOURNEY_STEPS: readonly SchoolJourneyStep[] = [
  'memory', 'teacher', 'results', 'notebook', 'compare', 'judgment', 'complete',
];

export const SCHOOL_SOURCE_DETAILS: ReadonlyArray<{
  id: Act2SchoolEvidenceId;
  flag: string;
  label: string;
  summary: string;
}> = [
  { id: 'teacher-account', flag: 'FLAG_A2_LEAVE_OF_ABSENCE_KNOWN', label: '班主任回忆', summary: '高二休学两个月；返校后更安静、疏远同学，几乎只学习。' },
  { id: 'rank-record', flag: 'FLAG_A2_SCORE_CHANGE_KNOWN', label: '历次名次', summary: '王澳：600 → 400 → 300 → 130 → 88 → 53 → 20。' },
  { id: 'qiming-thankyou', flag: 'FLAG_A2_QIMING_NAME_FOUND', label: '成绩表下方的致谢', summary: '原文提到启明青少年成长中心两个月来对他的教育和培养。' },
];

export const SCHOOL_INFERENCES: ReadonlyArray<{ id: Act2SchoolInferenceId; label: string; explanation: string }> = [
  {
    id: 'bounded-timeline',
    label: '休学后，他的行为和成绩都发生了变化；致谢文字与这段时间有关，但现有材料不能证明具体原因。',
    explanation: '这个判断把时间顺序和材料写下的关联保留下来，也明确了原因仍未知。',
  },
  {
    id: 'qiming-caused-change',
    label: '启明的培养已经证明造成了小 A 的性情或身份变化。',
    explanation: '现有记录没有说明变化的原因，因此这条因果结论不能作为已证事实。',
  },
];

export function deriveSchoolJourneyHighWater(state: AppState): SchoolJourneyStep {
  const { flags } = state.game;
  const school = state.modules.act2Research.school;
  if (flags.FLAG_A2_SS_MATCH_CONFIRMED === true) return 'complete';
  if (school.symbolMatchConfirmed) return 'compare';
  const notebookRead = flags.FLAG_A2_SCHOOL_SS_FOUND === true
    && school.inspectedHotspotIds.includes('HOTSPOT_A2_T05_SCHOLAR_NOTE');
  if (notebookRead) return 'notebook';
  if (flags.FLAG_A2_SCORE_CHANGE_KNOWN === true && flags.FLAG_A2_QIMING_NAME_FOUND === true) return 'results';
  if (flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN === true) return 'teacher';
  return 'memory';
}

export function deriveInitialSchoolStep(state: AppState): SchoolJourneyStep {
  return deriveSchoolJourneyHighWater(state);
}

/** Adds only source IDs whose existing read flags prove the material was already opened. */
export function synchronizeReadSchoolSources(manager: {
  getState(): AppState;
  toggleAct2SchoolEvidence(id: Act2SchoolEvidenceId): void;
}): void {
  let state = manager.getState();
  for (const source of SCHOOL_SOURCE_DETAILS) {
    if (state.game.flags[source.flag] !== true || state.modules.act2Research.school.selectedEvidenceIds.includes(source.id)) continue;
    manager.toggleAct2SchoolEvidence(source.id);
    state = manager.getState();
  }
}
