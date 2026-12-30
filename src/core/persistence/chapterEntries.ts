import { buildLegacyChapterEntry, readChapterEntrySnapshot } from '../chapterNavigation';
import type { AppState } from '../types';
import type { SaveStoragePort } from './browserStorage';
import {
  chapterHistoryWithProgress, deriveReachedChapter, readChapterHistory, recordChapterEntry,
  writeChapterHistory, type ChapterHistory, type ChapterId,
} from './chapterHistory';

export function rememberChapterEntry(chapter: ChapterId, state: AppState, storage?: SaveStoragePort): void {
  const read = readChapterHistory(storage);
  if (read.kind === 'unavailable') return;
  const history = chapterHistoryWithProgress(read.history, deriveReachedChapter(state));
  writeChapterHistory(recordChapterEntry(history, chapter, state), storage);
}

/** Loading and replay repair the same reached entries without replacing valid snapshots. */
export function withReachedEntries(saved: ChapterHistory, state: AppState): ChapterHistory {
  const reached = deriveReachedChapter(state);
  let history = chapterHistoryWithProgress(saved, reached);
  for (const chapter of [2, 3, 4] as const) {
    if (chapter > reached || readChapterEntrySnapshot(history.snapshots[chapter], chapter)) continue;
    const entry = buildLegacyChapterEntry(state, chapter);
    if (!entry) continue;
    const snapshots = { ...history.snapshots };
    delete snapshots[chapter];
    history = recordChapterEntry({ ...history, snapshots }, chapter, entry);
  }
  return history;
}

export function backfillChapterHistory(state: AppState, storage?: SaveStoragePort): void {
  const read = readChapterHistory(storage);
  if (read.kind !== 'unavailable') writeChapterHistory(withReachedEntries(read.history, state), storage);
}
