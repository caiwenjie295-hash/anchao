import { hasReadAllTales, taleById, taleCardById, taleCards, taleEvidenceById, taleNoteIdById } from '../../../data/act2TalesData';
import type { Act2ResearchState, AppState } from '../../types';
import { setFlag } from '../applications';
import { domainPlan, type DomainPlan, type DomainStep } from '../plans';
import { noDomainChange, type DomainTransition } from '../transitions';
import { announce, ensureFlag, ensureNote, patchResearch } from './research';

type TaleInference = NonNullable<Act2ResearchState['tales']['selectedInferenceId']>;
const taleInferences: readonly TaleInference[] = ['accompanied-change', 'recovery-or-imitation', 'complete-transfer'];

export function readTale(state: AppState, taleId: string): DomainPlan {
  const tales = state.modules.act2Research.tales;
  const id = taleId.trim();
  const tale = taleById.get(id);
  if (state.modules.act2Research.stage !== 'tales' || !id || !tale || tales.readTaleIds.includes(id)) return domainPlan();
  return domainPlan([
    (current) => patchResearch(current, 'tales', { readTaleIds: [...current.modules.act2Research.tales.readTaleIds, id] }),
    (current) => setFlag(current, tale.readFlagId ?? '', true),
    announce({ type: 'act2:tale-read', payload: { taleId: id } }),
  ]);
}

export function collectTale(state: AppState, taleId: string): DomainPlan {
  const tales = state.modules.act2Research.tales;
  const id = taleId.trim();
  if (state.modules.act2Research.stage !== 'tales' || !id || !taleById.has(id) || !tales.readTaleIds.includes(id) || tales.collectedTaleIds.includes(id)) return domainPlan();
  return domainPlan([
    (current) => patchResearch(current, 'tales', { collectedTaleIds: [...current.modules.act2Research.tales.collectedTaleIds, id] }),
    ensureNote(taleNoteIdById.get(id) ?? ''),
    announce({ type: 'act2:tale-collected', payload: { taleId: id } }),
  ]);
}

export function toggleTaleEvidence(state: AppState, evidenceId: string): DomainPlan {
  const id = evidenceId.trim();
  const evidence = taleEvidenceById.get(id);
  const tales = state.modules.act2Research.tales;
  if (state.modules.act2Research.stage !== 'tales' || !evidence || !tales.readTaleIds.includes(evidence.taleId)) return domainPlan();
  const supportingEvidenceIds = tales.supportingEvidenceIds.includes(id) ? tales.supportingEvidenceIds.filter((savedId) => savedId !== id) : [...tales.supportingEvidenceIds, id];
  const collectedTaleIds = tales.collectedTaleIds.includes(evidence.taleId) ? tales.collectedTaleIds : [...tales.collectedTaleIds, evidence.taleId];
  const steps: DomainStep[] = [(current) => patchResearch(current, 'tales', { supportingEvidenceIds, collectedTaleIds })];
  if (!tales.collectedTaleIds.includes(evidence.taleId)) {
    steps.push(
      ensureNote(taleNoteIdById.get(evidence.taleId) ?? ''),
      announce({ type: 'act2:tale-collected', payload: { taleId: evidence.taleId } }),
    );
  }
  return domainPlan(steps);
}

export function selectTaleInference(state: AppState, inferenceId: TaleInference): DomainTransition {
  if (state.modules.act2Research.stage !== 'tales' || !taleInferences.includes(inferenceId) || state.modules.act2Research.tales.inferenceAcknowledged) return noDomainChange(state);
  return patchResearch(state, 'tales', { selectedInferenceId: inferenceId });
}

export function inferTransferPattern(state: AppState, inferenceId: TaleInference): DomainPlan<'blocked' | 'insufficient' | 'overclaim' | 'accepted'> {
  const tales = state.modules.act2Research.tales;
  if (state.modules.act2Research.stage !== 'tales' || !taleInferences.includes(inferenceId)) return domainPlan([], 'blocked');
  if (tales.inferenceAcknowledged) return domainPlan([], 'accepted');
  const steps: DomainStep[] = [(current) => patchResearch(current, 'tales', { selectedInferenceId: inferenceId })];
  if (!hasReadAllTales(tales.readTaleIds)) return domainPlan(steps, 'blocked');
  if (inferenceId === 'recovery-or-imitation') return domainPlan(steps, 'insufficient');
  if (inferenceId === 'complete-transfer') return domainPlan(steps, 'overclaim');
  steps.push(...recordTransferInference);
  return domainPlan(steps, 'accepted');
}

export function placeTaleCard(state: AppState, cardId: string): DomainTransition {
  const tales = state.modules.act2Research.tales;
  const id = cardId.trim();
  if (state.modules.act2Research.stage !== 'tales' || !id || !taleCardById.has(id) || tales.collectedTaleIds.length !== taleById.size || tales.placedCardIds.includes(id)) return noDomainChange(state);
  return patchResearch(state, 'tales', { placedCardIds: [...tales.placedCardIds, id] }, [
    { type: 'act2:tale-card-placed', payload: { cardId: id } },
  ]);
}

export function finishTaleSorting(state: AppState): DomainPlan {
  const tales = state.modules.act2Research.tales;
  if (state.modules.act2Research.stage !== 'tales' || tales.sorted || tales.placedCardIds.length !== taleCards.length) return domainPlan();
  return domainPlan([
    (current) => patchResearch(current, 'tales', { sorted: true }),
    ensureFlag('FLAG_A2_TALES_SORTED'),
    announce({ type: 'act2:tales-sorted', payload: {} }),
  ]);
}

const recordTransferInference: readonly DomainStep[] = [
  (current) => patchResearch(current, 'tales', { inferenceAcknowledged: true }),
  ensureNote('NOTE_A2_T04_004'),
  ensureFlag('FLAG_A2_TRANSFER_RULE_INFERRED'),
  announce({ type: 'act2:transfer-inferred', payload: {} }),
];

export function acknowledgeTransferInference(state: AppState): DomainPlan {
  const tales = state.modules.act2Research.tales;
  if (state.modules.act2Research.stage !== 'tales' || !tales.sorted || tales.inferenceAcknowledged) return domainPlan();
  return domainPlan(recordTransferInference);
}
