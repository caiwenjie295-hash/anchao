import type {
  Act2QimingCaseId, Act2QimingConclusionId, Act2QimingNicknameAssessment, AppState,
} from '../../types';
import { domainPlan, type DomainPlan, type DomainStep } from '../plans';
import { domainChange, noDomainChange, type DomainTransition, type DomainEvent } from '../transitions';
import { announce, ensureFlag, ensureNote, patchResearch } from './research';

export type Act2QimingCaseReviewResult = 'recorded' | 'already-recorded' | 'wrong-stage' | 'missing-source' | 'invalid-source' | 'unsupported-conclusion';

export function enterQimingResearch(state: AppState): DomainTransition {
  if (state.modules.act2Research.stage !== 'school' || state.game.flags.FLAG_A2_SS_MATCH_CONFIRMED !== true) return noDomainChange(state);
  return domainChange(state, {
    ...state,
    game: { ...state.game, phase: 'A2_T06' },
    modules: { ...state.modules, act2Research: { ...state.modules.act2Research, stage: 'qiming' } },
  }, [{ type: 'act2:qiming-entered', payload: {} }, { type: 'phase:changed', payload: { phase: 'A2_T06' } }]);
}

const maybeQimingMatchNote: DomainStep = (state) => state.game.flags.FLAG_A2_HUANG_MATCH_INFERRED === true
  && state.game.flags.FLAG_A2_ZHONG_MATCH_INFERRED === true
  ? ensureNote('NOTE_A2_T06_003')(state)
  : noDomainChange(state);

export function inferQimingNameMatch(state: AppState, person: 'huang' | 'zhong'): DomainPlan {
  const { game, modules } = state;
  const pages = modules.browser.visitedPageIds;
  if ((person !== 'huang' && person !== 'zhong') || modules.act2Research.stage !== 'qiming'
    || game.flags.FLAG_A2_QIMING_TESTIMONIALS_READ !== true || game.flags.FLAG_A2_QIMING_FORUM_FOUND !== true
    || !pages.includes('PAGE_A2_T06_004') || !pages.includes('PAGE_A2_T06_006')
    || (person === 'zhong' && !pages.includes('PAGE_A2_T06_007'))) return domainPlan();
  const flagId = person === 'huang' ? 'FLAG_A2_HUANG_MATCH_INFERRED' : 'FLAG_A2_ZHONG_MATCH_INFERRED';
  if (game.flags[flagId] === true) return domainPlan();
  return domainPlan([
    ensureFlag(flagId),
    announce({ type: 'act2:qiming-name-matched', payload: { person } }),
    maybeQimingMatchNote,
  ]);
}

export function recordQimingNicknameAssessment(state: AppState, assessment: Act2QimingNicknameAssessment): DomainPlan<boolean> {
  const pages = state.modules.browser.visitedPageIds;
  if (state.modules.act2Research.stage !== 'qiming' || (!pages.includes('PAGE_A2_T06_006') && !pages.includes('PAGE_A2_T06_007'))
    || (assessment !== 'possible-unverified' && assessment !== 'not-enough-evidence')) return domainPlan([], false);
  if (state.modules.act2Research.t06.nicknameAssessment === assessment) return domainPlan([], true);
  return domainPlan([(current) => patchResearch(current, 't06', { nicknameAssessment: assessment })], true);
}

const caseSources: Record<Act2QimingCaseId, readonly string[]> = {
  huang: ['PAGE_A2_T06_004', 'PAGE_A2_T06_008'],
  zhong: ['PAGE_A2_T06_004', 'PAGE_A2_T06_009'],
};

export function reviewQimingCase(state: AppState, caseId: Act2QimingCaseId, sourcePageIds: string[], conclusionId: Act2QimingConclusionId): DomainPlan<Act2QimingCaseReviewResult> {
  const result = (value: Act2QimingCaseReviewResult) => domainPlan<Act2QimingCaseReviewResult>([], value);
  if (state.modules.act2Research.stage !== 'qiming') return result('wrong-stage');
  if (!Object.hasOwn(caseSources, caseId)) return result('invalid-source');
  const requiredPages = [...caseSources[caseId]];
  const supplied = [...new Set(sourcePageIds)];
  if (supplied.length !== requiredPages.length || supplied.some((id) => !requiredPages.includes(id))) return result('invalid-source');
  if (!requiredPages.every((id) => state.modules.browser.visitedPageIds.includes(id))) return result('missing-source');
  if (conclusionId !== 'public-claims-and-followup-differ') return result('unsupported-conclusion');
  if (state.modules.act2Research.t06.reviewedCases.some((review) => review.caseId === caseId)) return result('already-recorded');
  const allCasesReviewed = Object.keys(caseSources).every((id) =>
    id === caseId || state.modules.act2Research.t06.reviewedCases.some((review) => review.caseId === id));
  const wasComplete = state.game.flags.FLAG_A2_OTHER_CASES_ABNORMAL === true;
  const addedCompletionNote = allCasesReviewed && !state.modules.notepad.autoEntryIds.includes('NOTE_A2_T06_004');
  const events: DomainEvent[] = [{ type: 'act2:qiming-case-reviewed', payload: { caseId } }];
  if (allCasesReviewed && !wasComplete) {
    events.push({ type: 'act2:qiming-cases-confirmed', payload: {} }, { type: 'flag:changed', payload: { flagId: 'FLAG_A2_OTHER_CASES_ABNORMAL', value: true } });
    if (addedCompletionNote) events.push({ type: 'notepad:auto-entry-added', payload: { entryId: 'NOTE_A2_T06_004' } });
  }
  // The decision, completion flag and note must be visible in the same snapshot.
  return domainPlan([(current) => {
    const { game, modules } = current;
    const { act2Research, notepad } = modules;
    const review = { caseId, sourcePageIds: requiredPages, conclusionId };
    const t06 = { ...act2Research.t06, reviewedCases: [...act2Research.t06.reviewedCases, review] };
    const autoEntryIds = addedCompletionNote && !notepad.autoEntryIds.includes('NOTE_A2_T06_004')
      ? [...notepad.autoEntryIds, 'NOTE_A2_T06_004']
      : notepad.autoEntryIds;
    const flags = allCasesReviewed ? { ...game.flags, FLAG_A2_OTHER_CASES_ABNORMAL: true } : game.flags;
    return domainChange(current, {
      ...current,
      game: { ...game, flags },
      modules: { ...modules, act2Research: { ...act2Research, t06 }, notepad: { ...notepad, autoEntryIds } },
    }, events);
  }], 'recorded');
}
