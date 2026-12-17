import type { Act2ResearchState, AppState } from '../../types';
import { addNotepadAutoEntry, setFlag } from '../applications';
import type { DomainStep } from '../plans';
import { domainChange, noDomainChange, type DomainEvent, type DomainTransition } from '../transitions';

/** Update just one investigation while retaining the other scenes' object identities. */
export function patchResearch<K extends Exclude<keyof Act2ResearchState, 'stage'>>(
  state: AppState,
  scene: K,
  patch: Partial<Act2ResearchState[K]>,
  events: readonly DomainEvent[] = [],
): DomainTransition {
  const research = state.modules.act2Research;
  const act2Research = { ...research, [scene]: { ...research[scene], ...patch } };
  return domainChange(state, { ...state, modules: { ...state.modules, act2Research } }, events);
}

export const ensureFlag = (flagId: string): DomainStep => (state) =>
  state.game.flags[flagId] === true ? noDomainChange(state) : setFlag(state, flagId, true);

export const ensureNote = (entryId: string): DomainStep => (state) =>
  state.modules.notepad.autoEntryIds.includes(entryId) ? noDomainChange(state) : addNotepadAutoEntry(state, entryId);

/** An event can be observed without publishing state or scheduling another save. */
export const announce = (event: DomainEvent): DomainStep => (state) =>
  noDomainChange(state, undefined, [event]);
