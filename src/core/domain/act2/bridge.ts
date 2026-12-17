import { bridgeFlagIds, bridgeNoteIds, bridgeResolution } from '../../../data/act2BridgeData';
import { isAct2EvidenceAssetId, type AppState, type HeibumuNamePart } from '../../types';
import { domainPlan, type DomainPlan, type DomainStep } from '../plans';
import { noDomainChange, type DomainTransition } from '../transitions';
import { announce, ensureFlag, ensureNote, patchResearch } from './research';

const nameParts: HeibumuNamePart[] = ['first', 'middle', 'last'];
const heibumuName = { first: '黑', middle: '补', last: '母' } as const;
const heibumuNameText = '黑补母';
export const heibumuNameSolvedFlag = 'FLAG_A2_HEIBUMU_NAME_SOLVED';

export const recordHeibumuName: readonly DomainStep[] = [
  ensureFlag(heibumuNameSolvedFlag),
  announce({ type: 'act2:name-solved', payload: { name: heibumuNameText } }),
];

export function talkToElder(state: AppState, elderId: string): DomainTransition {
  const bridge = state.modules.act2Research.bridge;
  const id = elderId.trim();
  if (state.modules.act2Research.stage !== 'bridge' || !id || bridge.talkedElderIds.includes(id)) return noDomainChange(state);
  return patchResearch(state, 'bridge', { talkedElderIds: [...bridge.talkedElderIds, id] }, [
    { type: 'act2:elder-talked', payload: { elderId: id } },
  ]);
}

export function showEvidence(state: AppState, assetId: string): DomainTransition {
  const bridge = state.modules.act2Research.bridge;
  const asset = assetId.trim();
  if (state.modules.act2Research.stage !== 'bridge' || !isAct2EvidenceAssetId(asset) || bridge.shownEvidenceAssetIds.includes(asset)) return noDomainChange(state);
  return patchResearch(state, 'bridge', { shownEvidenceAssetIds: [...bridge.shownEvidenceAssetIds, asset], heardPhrase: true }, [
    { type: 'act2:evidence-shown', payload: { assetId: asset } },
  ]);
}

export function setNameChoice(state: AppState, part: HeibumuNamePart, value: string): DomainTransition {
  const bridge = state.modules.act2Research.bridge;
  const choice = value.trim();
  if (state.modules.act2Research.stage !== 'bridge' || !bridge.heardPhrase || !choice || !nameParts.includes(part) || bridge.nameChoices[part] === choice) return noDomainChange(state);
  return patchResearch(state, 'bridge', { nameChoices: { ...bridge.nameChoices, [part]: choice } });
}

export function confirmName(state: AppState): DomainPlan {
  const bridge = state.modules.act2Research.bridge;
  const { first, middle, last } = bridge.nameChoices;
  if (state.modules.act2Research.stage !== 'bridge' || !bridge.heardPhrase || first !== heibumuName.first || middle !== heibumuName.middle || last !== heibumuName.last || state.game.flags[heibumuNameSolvedFlag] === true) return domainPlan();
  return domainPlan(recordHeibumuName);
}

/** The oral account names a source to check. Older saves may already have resolved the spelling. */
export function reconcileAct2BridgeProgress(state: AppState): DomainPlan {
  const steps: DomainStep[] = [];
  if (state.modules.act2Research.bridge.heardPhrase) {
    steps.push(
      ensureFlag(bridgeFlagIds.evidenceShown),
      ensureFlag(bridgeFlagIds.audioHeard),
      ensureNote(bridgeNoteIds.phraseHeard),
    );
  }
  if (state.modules.act2Research.bridge.heardPhrase || state.game.flags[heibumuNameSolvedFlag] === true) {
    steps.push(ensureFlag(bridgeResolution.flagId), ensureNote(bridgeResolution.noteId));
  }
  return domainPlan(steps);
}
