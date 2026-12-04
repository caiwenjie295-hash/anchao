import type { AppState, Act2SchoolEvidenceId } from '../../../core/types';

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
