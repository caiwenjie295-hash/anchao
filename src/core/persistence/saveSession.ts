import { createDefaultState } from '../defaultState';
import type { SavePolicy } from '../domain/transitions';
import type { EventBus } from '../eventBus';
import { resolveChapterEntry, type ChapterId } from '../chapterNavigation';
import type { AppState } from '../types';
import {
  clearReadingUiState, importSaveText, readProtectedOriginalSave, readRecentSaveBackup, readSave,
  restoreRecentSaveBackup, writeSaveState, type SaveImportResult, type SaveRecoveryWriteOptions, type SaveWriteResult,
} from '../saveManager';
import type { SaveStoragePort } from './browserStorage';
import { backfillChapterHistory, withReachedEntries } from './chapterEntries';
import { clearChapterHistory, readChapterHistory, writeChapterHistory } from './chapterHistory';
import {
  isProtectionFailure, noSaveRecovery, recoverySnapshot, statusForRecovery,
  type SaveRecoveryActionResult, type SaveRecoveryState, type SaveStatus,
} from './saveRecoveryState';
import { SaveScheduler } from './saveScheduler';

type StateListener = () => void;

/** Keeps storage and recovery policy out of story actions. Always read the latest published state. */
export class SaveSession {
  private readonly scheduler = new SaveScheduler(() => this.persistCurrentState());
  private saveStatus = 'saved' as SaveStatus;
  private saveStatusSubscribers = new Set<StateListener>();
  private recoveryState: SaveRecoveryState = noSaveRecovery;
  private recoveryStateSubscribers = new Set<StateListener>();

  constructor(
    private readonly bus: EventBus,
    private readonly storage: SaveStoragePort | undefined,
    private readonly getState: () => AppState,
    private readonly publish: (next: AppState) => void,
  ) {}

  load(): AppState {
    const result = readSave(this.storage);
    this.recoveryState = recoverySnapshot(result, this.storage);
    this.saveStatus = statusForRecovery(this.recoveryState);
    if (result.kind !== 'loaded') return createDefaultState();
    backfillChapterHistory(result.state, this.storage);
    return result.state;
  }

  getSaveStatus = (): SaveStatus => this.saveStatus;

  subscribeSaveStatus = (listener: StateListener): (() => void) => {
    this.saveStatusSubscribers.add(listener);
    return () => this.saveStatusSubscribers.delete(listener);
  };

  getRecoveryState = (): SaveRecoveryState => this.recoveryState;

  subscribeRecoveryState = (listener: StateListener): (() => void) => {
    this.recoveryStateSubscribers.add(listener);
    return () => this.recoveryStateSubscribers.delete(listener);
  };

  private setRecoveryState(state: SaveRecoveryState): void {
    if (JSON.stringify(this.recoveryState) === JSON.stringify(state)) return;
    this.recoveryState = state;
    this.recoveryStateSubscribers.forEach((listener) => listener());
  }

  private setSaveStatus(status: SaveStatus): void {
    if (this.saveStatus === status) return;
    this.saveStatus = status;
    this.saveStatusSubscribers.forEach((listener) => listener());
  }

  save(policy: SavePolicy = 'immediate'): void {
    if (policy === 'deferred' && this.recoveryState.kind === 'none') {
      this.scheduler.defer();
      this.setSaveStatus('saving');
      return;
    }
    this.scheduler.cancel();
    this.persistCurrentState();
  }

  private persistCurrentState(): void {
    if (this.recoveryState.kind !== 'none') {
      this.setSaveStatus(statusForRecovery(this.recoveryState));
      return;
    }
    const result = writeSaveState(this.getState(), this.storage);
    if (!result.ok) return this.writeFailed(result);
    this.setSaveStatus('saved');
    this.bus.emit('save:completed', { schemaVersion: 13 });
  }

  private writeFailed(result: Extract<SaveWriteResult, { ok: false }>): void {
    if (result.recovery) this.setRecoveryState(recoverySnapshot(result.recovery, this.storage));
    else if (result.reason === 'storage-unavailable' || result.reason === 'backup-unavailable') {
      this.setRecoveryState(recoverySnapshot({ kind: 'unavailable' }, this.storage));
    }
    this.setSaveStatus(result.reason === 'recovery-required' || isProtectionFailure(result.reason)
      ? 'recovery-required' : 'unavailable');
  }

  /** Replay preserves later chapters. Backup restoration also retains reading positions. */
  private replaceProgress(next: AppState, source: 'reset' | 'replay' | 'import' | 'backup'): void {
    this.scheduler.cancel();
    if (source !== 'backup') clearReadingUiState();
    this.publish(next);
    this.setRecoveryState(noSaveRecovery);
    this.setSaveStatus('saved');
    if (source === 'reset') this.bus.emit('progress:reset', { schemaVersion: 13 });
    this.bus.emit('save:completed', { schemaVersion: 13 });
    if (source === 'import' || source === 'backup') {
      backfillChapterHistory(next, this.storage);
      this.bus.emit('save:imported', { schemaVersion: 13 });
    }
  }

  resetProgress(): boolean {
    if (this.recoveryState.kind !== 'none') return false;
    this.scheduler.cancel();
    const previousHistory = readChapterHistory(this.storage);
    if (previousHistory.kind === 'unavailable') {
      this.setSaveStatus('unavailable');
      return false;
    }
    if (!clearChapterHistory(this.storage)) {
      this.setSaveStatus('unavailable');
      return false;
    }
    const next = createDefaultState();
    const result = writeSaveState(next, this.storage);
    if (!result.ok) {
      writeChapterHistory(previousHistory.history, this.storage);
      this.writeFailed(result);
      return false;
    }
    this.replaceProgress(next, 'reset');
    return true;
  }

  /** Persist a chapter choice before publishing it; the original save recovery path remains authoritative. */
  replayChapter(chapter: ChapterId): { ok: true } | { ok: false; reason: string } {
    if (this.recoveryState.kind !== 'none') return { ok: false, reason: 'recovery-required' };
    const historyRead = readChapterHistory(this.storage);
    if (historyRead.kind === 'unavailable') return { ok: false, reason: 'storage-unavailable' };
    const state = this.getState();
    const history = withReachedEntries(historyRead.history, state);
    const target = resolveChapterEntry(state, history, chapter);
    if (!target) return { ok: false, reason: 'chapter-locked' };
    if (!writeChapterHistory(history, this.storage)) {
      this.setSaveStatus('unavailable');
      return { ok: false, reason: 'storage-unavailable' };
    }
    const result = this.importProgress(JSON.stringify(target), {}, 'replay');
    return result.ok ? { ok: true } : result;
  }

  exportOriginalSave(): string | null {
    return 'originalText' in this.recoveryState ? this.recoveryState.originalText ?? null : null;
  }

  exportProtectedOriginalSave(): string | null {
    return this.recoveryState.kind === 'none'
      ? readProtectedOriginalSave(this.storage)
      : this.recoveryState.protectedOriginalText ?? readProtectedOriginalSave(this.storage);
  }

  refreshSaveRecovery(options: SaveRecoveryWriteOptions = {}): SaveRecoveryActionResult {
    const result = readSave(this.storage);
    if (result.kind === 'loaded') {
      if (this.recoveryState.kind === 'none') return { ok: true };
      this.scheduler.cancel();
      this.setRecoveryState({
        kind: 'device-save-available',
        savedSaveText: JSON.stringify(result.state, null, 2),
        ...('originalText' in this.recoveryState && this.recoveryState.originalText !== undefined ? { originalText: this.recoveryState.originalText } : {}),
        backupAvailable: readRecentSaveBackup(this.storage).kind === 'loaded',
        protectedOriginalText: readProtectedOriginalSave(this.storage),
      });
      this.setSaveStatus('recovery-required');
      return { ok: false, reason: 'device-save-available' };
    }
    if (result.kind === 'empty' && this.recoveryState.kind !== 'none') {
      const write = writeSaveState(this.getState(), this.storage, {
        ...options,
        preserveOriginalText: this.exportOriginalSave() ?? undefined,
      });
      if (write.ok) {
        this.scheduler.cancel();
        this.setRecoveryState(noSaveRecovery);
        this.setSaveStatus('saved');
        this.bus.emit('save:completed', { schemaVersion: 13 });
        return { ok: true };
      }
      if (write.recovery) this.setRecoveryState(recoverySnapshot(write.recovery, this.storage));
      else {
        const originalText = this.exportOriginalSave();
        this.setRecoveryState(recoverySnapshot({ kind: 'unavailable', ...(originalText === null ? {} : { raw: originalText }) }, this.storage));
      }
      this.setSaveStatus(isProtectionFailure(write.reason) || write.reason === 'recovery-required'
        ? 'recovery-required'
        : 'unavailable');
      return { ok: false, reason: write.reason };
    }
    const snapshot = recoverySnapshot(result, this.storage);
    if (snapshot.kind !== 'none') this.scheduler.cancel();
    this.setRecoveryState(snapshot);
    this.setSaveStatus(statusForRecovery(snapshot));
    return { ok: false, reason: result.kind === 'unavailable' ? 'storage-unavailable' : 'recovery-required' };
  }

  adoptAvailableSave(options: SaveRecoveryWriteOptions = {}): SaveRecoveryActionResult {
    if (this.recoveryState.kind !== 'device-save-available') return { ok: false, reason: 'device-save-changed' };
    const savedSaveText = this.recoveryState.savedSaveText;
    const result = readSave(this.storage);
    if (result.kind !== 'loaded') {
      this.setRecoveryState(recoverySnapshot(result, this.storage));
      this.setSaveStatus(result.kind === 'unavailable' ? 'unavailable' : 'recovery-required');
      return { ok: false, reason: result.kind === 'unavailable' ? 'storage-unavailable' : 'device-save-changed' };
    }
    const currentSaveText = JSON.stringify(result.state, null, 2);
    if (currentSaveText !== savedSaveText) {
      this.setRecoveryState({ ...this.recoveryState, savedSaveText: currentSaveText, backupAvailable: readRecentSaveBackup(this.storage).kind === 'loaded' });
      this.setSaveStatus('recovery-required');
      return { ok: false, reason: 'device-save-changed' };
    }
    const originalText = this.recoveryState.originalText;
    if (originalText !== undefined) {
      const write = writeSaveState(result.state, this.storage, { ...options, preserveOriginalText: originalText });
      if (!write.ok) {
        this.setSaveStatus(isProtectionFailure(write.reason) ? 'recovery-required' : 'unavailable');
        return { ok: false, reason: write.reason };
      }
    }
    this.replaceProgress(result.state, 'import');
    return { ok: true };
  }

  restoreSaveBackup(options: SaveRecoveryWriteOptions = {}): SaveRecoveryActionResult {
    this.scheduler.cancel();
    const result = restoreRecentSaveBackup(this.storage, { ...options, preserveOriginalText: this.exportOriginalSave() ?? undefined });
    if (!result.ok) {
      this.setSaveStatus(isProtectionFailure(result.reason) ? 'recovery-required' : 'unavailable');
      this.setRecoveryState(recoverySnapshot(readSave(this.storage), this.storage));
      return { ok: false, reason: result.reason };
    }
    this.replaceProgress(result.state, 'backup');
    return { ok: true };
  }

  restartFromRecovery(options: SaveRecoveryWriteOptions = {}): SaveRecoveryActionResult {
    if (this.recoveryState.kind === 'none') return { ok: false, reason: 'recovery-required' };
    this.scheduler.cancel();
    const state = createDefaultState();
    const result = writeSaveState(state, this.storage, { ...options, preserveOriginalText: this.exportOriginalSave() ?? undefined, allowInvalidOverwrite: true });
    if (!result.ok) {
      this.setSaveStatus(isProtectionFailure(result.reason) ? 'recovery-required' : 'unavailable');
      if (result.recovery) this.setRecoveryState(recoverySnapshot(result.recovery, this.storage));
      return { ok: false, reason: result.reason };
    }
    this.replaceProgress(state, 'reset');
    return { ok: true };
  }

  importProgress(serialized: string, options: SaveRecoveryWriteOptions, source: 'replay' | 'import'): SaveImportResult {
    const result = importSaveText(serialized, this.storage, { ...options, preserveOriginalText: this.exportOriginalSave() ?? undefined });
    if (!result.ok) {
      if (isProtectionFailure(result.reason)) {
        this.setRecoveryState(recoverySnapshot(readSave(this.storage), this.storage));
        this.setSaveStatus('recovery-required');
      } else if (result.reason === 'storage-unavailable' || result.reason === 'backup-unavailable') this.setSaveStatus('unavailable');
      return result;
    }
    this.replaceProgress(result.state, source);
    return result;
  }
}
