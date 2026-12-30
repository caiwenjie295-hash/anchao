import {
  readProtectedOriginalSave, readRecentSaveBackup,
  type SaveReadResult, type SaveWriteFailureReason,
} from '../saveManager';
import type { SaveStoragePort } from './browserStorage';

export type SaveStatus = 'saved' | 'saving' | 'unavailable' | 'recovery-required';

export type SaveRecoveryState =
  | { kind: 'none' }
  | { kind: 'device-save-available'; savedSaveText: string; originalText?: string; backupAvailable: boolean; protectedOriginalText: string | null }
  | { kind: 'backup-only'; backupAvailable: true; protectedOriginalText: string | null }
  | { kind: 'corrupt'; originalText: string; backupAvailable: boolean; protectedOriginalText: string | null }
  | { kind: 'unsupported-version'; originalText: string; version: number; backupAvailable: boolean; protectedOriginalText: string | null }
  | { kind: 'unavailable'; originalText?: string; backupAvailable: boolean; protectedOriginalText: string | null };

export type SaveRecoveryActionResult = { ok: true } | { ok: false; reason: SaveWriteFailureReason | 'backup-not-found' | 'device-save-available' | 'device-save-changed' };

export const noSaveRecovery: SaveRecoveryState = Object.freeze({ kind: 'none' });

export function recoverySnapshot(result: SaveReadResult, storage?: SaveStoragePort): SaveRecoveryState {
  const backup = readRecentSaveBackup(storage);
  const protectedOriginalText = readProtectedOriginalSave(storage);
  const backupAvailable = backup.kind === 'loaded';
  if (result.kind === 'empty') return backupAvailable ? { kind: 'backup-only', backupAvailable: true, protectedOriginalText } : noSaveRecovery;
  if (result.kind === 'loaded') return noSaveRecovery;
  if (result.kind === 'corrupt') return { kind: 'corrupt', originalText: result.raw, backupAvailable, protectedOriginalText };
  if (result.kind === 'unsupported-version') return { kind: 'unsupported-version', originalText: result.raw, version: result.version, backupAvailable, protectedOriginalText };
  return { kind: 'unavailable', ...(result.raw === undefined ? {} : { originalText: result.raw }), backupAvailable, protectedOriginalText };
}

export function statusForRecovery(state: SaveRecoveryState): SaveStatus {
  if (state.kind === 'none') return 'saved';
  return state.kind === 'unavailable' ? 'unavailable' : 'recovery-required';
}

export function isProtectionFailure(reason: string): boolean {
  return reason === 'recovery-slot-occupied' || reason === 'recovery-protection-failed';
}
