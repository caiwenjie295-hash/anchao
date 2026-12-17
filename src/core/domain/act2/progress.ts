import type { Act2ActiveStage, Act2Stage, AppState, GamePhase } from '../../types';
import { domainChange, noDomainChange, type DomainTransition } from '../transitions';

const activeStages: Act2ActiveStage[] = ['search', 'bridge', 'library', 'tales'];
const stageOrder: Act2Stage[] = ['inactive', 'search', 'bridge', 'library', 'tales', 'school', 'qiming', 'finale'];
const stagePhases: Record<Act2ActiveStage, GamePhase> = { search: 'A2_T01', bridge: 'A2_T02', library: 'A2_T03', tales: 'A2_T04' };

export function startSecondAct(state: AppState): DomainTransition {
  if (state.game.flags.FLAG_A1_COMPLETE !== true || state.modules.act2Research.stage !== 'inactive') return noDomainChange(state);
  return domainChange(state, {
    ...state,
    game: { ...state.game, act: 2, phase: 'A2_T01' },
    modules: { ...state.modules, act2Research: { ...state.modules.act2Research, stage: 'search' } },
  }, [{ type: 'act2:started', payload: { act: 2 } }, { type: 'phase:changed', payload: { phase: 'A2_T01' } }]);
}

export function setStage(state: AppState, stage: Act2ActiveStage): DomainTransition {
  const current = state.modules.act2Research.stage;
  if (!activeStages.includes(stage) || current === 'inactive' || current === stage) return noDomainChange(state);
  if (stageOrder.indexOf(stage) !== stageOrder.indexOf(current) + 1) return noDomainChange(state);
  if (current === 'search' && stage === 'bridge' && state.game.flags.FLAG_A2_OFFLINE_RESEARCH_NEEDED !== true) return noDomainChange(state);
  if (stage === 'tales' && state.game.flags.FLAG_A2_BUMU_RULE_BASIC_KNOWN !== true) return noDomainChange(state);
  const phase = stagePhases[stage];
  return domainChange(state, {
    ...state,
    game: { ...state.game, phase },
    modules: { ...state.modules, act2Research: { ...state.modules.act2Research, stage } },
  }, [{ type: 'act2:stage-changed', payload: { stage } }, { type: 'phase:changed', payload: { phase } }]);
}
