import { libraryEntryId, libraryNoteId, libraryTargetPageId, libraryFlagIds } from '../../../data/act2LibraryData';
import type { AppState } from '../../types';
import { heibumuNameSolvedFlag, recordHeibumuName } from './bridge';
import { domainPlan, type DomainPlan } from '../plans';
import { noDomainChange, type DomainTransition } from '../transitions';
import { announce, ensureFlag, ensureNote, patchResearch } from './research';

export function visitGazetteSection(state: AppState, sectionId: string): DomainTransition {
  const library = state.modules.act2Research.library;
  const id = sectionId.trim();
  if (state.modules.act2Research.stage !== 'library' || !id || library.visitedSectionIds.includes(id)) return noDomainChange(state);
  return patchResearch(state, 'library', { visitedSectionIds: [...library.visitedSectionIds, id] }, [
    { type: 'act2:gazette-section-visited', payload: { sectionId: id } },
  ]);
}

export function openGazetteVolume(state: AppState, volumeId: string): DomainTransition {
  const library = state.modules.act2Research.library;
  const id = volumeId.trim();
  if (state.modules.act2Research.stage !== 'library' || !id || library.visitedSectionIds.length === 0 || library.openedVolumeIds.includes(id)) return noDomainChange(state);
  return patchResearch(state, 'library', { openedVolumeIds: [...library.openedVolumeIds, id] }, [
    { type: 'act2:gazette-volume-opened', payload: { volumeId: id } },
  ]);
}

export function openGazettePage(state: AppState, pageId: string): DomainTransition {
  const library = state.modules.act2Research.library;
  const id = pageId.trim();
  if (state.modules.act2Research.stage !== 'library' || !id || library.openedVolumeIds.length === 0 || library.currentPageId === id) return noDomainChange(state);
  return patchResearch(state, 'library', { currentPageId: id }, [
    { type: 'act2:gazette-page-opened', payload: { pageId: id } },
  ]);
}

export function readGazetteTargetPage(state: AppState): DomainPlan {
  if (state.modules.act2Research.stage !== 'library' || state.modules.act2Research.library.currentPageId !== libraryTargetPageId) return domainPlan();
  const steps = [ensureFlag(libraryFlagIds.bumuzhiFound)];
  if (state.game.flags[heibumuNameSolvedFlag] !== true) steps.push(...recordHeibumuName);
  steps.push(ensureFlag(libraryFlagIds.ruleKnown), ensureNote(libraryNoteId),
    announce({ type: 'act2:gazette-entry-read', payload: { entryId: libraryEntryId } }));
  return domainPlan(steps);
}

export function toggleGazetteBookmark(state: AppState, pageId: string): DomainTransition {
  const library = state.modules.act2Research.library;
  const id = pageId.trim();
  if (state.modules.act2Research.stage !== 'library' || !id || library.currentPageId !== id) return noDomainChange(state);
  const bookmarkedPageIds = library.bookmarkedPageIds.includes(id) ? library.bookmarkedPageIds.filter((page) => page !== id) : [...library.bookmarkedPageIds, id];
  return patchResearch(state, 'library', { bookmarkedPageIds });
}

export function markGazetteKeyword(state: AppState, keywordId: string): DomainTransition {
  const library = state.modules.act2Research.library;
  const id = keywordId.trim();
  if (state.modules.act2Research.stage !== 'library' || !id || library.currentPageId === null || library.markedKeywordIds.includes(id)) return noDomainChange(state);
  return patchResearch(state, 'library', { markedKeywordIds: [...library.markedKeywordIds, id] }, [
    { type: 'act2:gazette-keyword-marked', payload: { keywordId: id } },
  ]);
}

export function excerptGazetteEntry(state: AppState, entryId: string): DomainTransition {
  const library = state.modules.act2Research.library;
  const id = entryId.trim();
  if (state.modules.act2Research.stage !== 'library' || !id || library.currentPageId === null || library.excerptedEntryIds.includes(id)) return noDomainChange(state);
  return patchResearch(state, 'library', { excerptedEntryIds: [...library.excerptedEntryIds, id] }, [
    { type: 'act2:gazette-entry-excerpted', payload: { entryId: id } },
  ]);
}
