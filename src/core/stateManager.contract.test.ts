import { afterEach, describe, expect, it, vi } from 'vitest';
import { libraryEntryId, libraryFlagIds, libraryNoteId, libraryTargetPageId } from '../data/act2LibraryData';
import { createDefaultState } from './defaultState';
import { EventBus } from './eventBus';
import { SAVE_KEY } from './saveManager';
import { StateManager } from './stateManager';

function setup(initial = createDefaultState()) {
  const values = new Map<string, string>();
  const bus = new EventBus();
  const manager = new StateManager(bus, initial, {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  });
  const trace: string[] = [];
  manager.subscribe(() => trace.push('publish'));
  manager.subscribeSaveStatus(() => trace.push(manager.getSaveStatus()));
  bus.on('save:completed', () => trace.push('persist'));
  bus.on('save:imported', () => trace.push('import'));
  bus.on('progress:reset', () => trace.push('reset'));
  bus.on('flag:changed', ({ flagId }) => trace.push(flagId));
  bus.on('notepad:auto-entry-added', ({ entryId }) => trace.push(entryId));
  return { manager, bus, trace, values };
}

describe('public action contracts', () => {
  afterEach(() => vi.useRealTimers());

  it('cancels a deferred save when a saving listener commits progress immediately', () => {
    vi.useFakeTimers();
    const { manager, trace } = setup();
    manager.subscribeSaveStatus(() => {
      if (manager.getSaveStatus() === 'saving') manager.setFlag('FLAG_FROM_LISTENER', true);
    });
    manager.setNotepadUserText('a');
    vi.advanceTimersByTime(400);
    expect(trace.filter(event => event === 'persist')).toHaveLength(1);
    expect(trace).toContain('FLAG_FROM_LISTENER');
  });

  it('resumes the gazette plan from the state produced by synchronous listeners', () => {
    const initial = createDefaultState();
    initial.modules.act2Research.stage = 'library';
    initial.modules.act2Research.library.currentPageId = libraryTargetPageId;
    const { manager, bus, trace, values } = setup(initial);
    bus.on('act2:name-solved', ({ name }) => {
      trace.push(name);
      manager.markMailRead('mail-from-listener');
    });
    bus.on('mail:opened', ({ mailId }) => trace.push(mailId));
    bus.on('act2:gazette-entry-read', ({ entryId }) => trace.push(entryId));

    manager.readAct2GazetteTargetPage();
    expect(trace).toEqual([
      'publish', 'persist', libraryFlagIds.bumuzhiFound,
      'publish', 'persist', 'FLAG_A2_HEIBUMU_NAME_SOLVED', '黑补母',
      'publish', 'persist', 'mail-from-listener',
      'publish', 'persist', libraryFlagIds.ruleKnown,
      'publish', 'persist', libraryNoteId, libraryEntryId,
    ]);
    expect(JSON.parse(values.get(SAVE_KEY)!)).toEqual(manager.getState());
    expect(manager.getState().modules.mail.readIds).toContain('mail-from-listener');
    expect(manager.getState().modules.act2Research.school).toBe(initial.modules.act2Research.school);

    trace.length = 0;
    manager.readAct2GazetteTargetPage();
    manager.markMailRead('mail-from-listener');
    expect(trace).toEqual([libraryEntryId, 'mail-from-listener']);
  });

  it('publishes a completed two-case investigation atomically and ignores duplicate reviews', () => {
    const initial = createDefaultState();
    initial.modules.act2Research.stage = 'qiming';
    const common = 'PAGE_A2_T06_004';
    const conclusion = 'public-claims-and-followup-differ';
    initial.modules.browser.visitedPageIds = [common, 'PAGE_A2_T06_008', 'PAGE_A2_T06_009'];
    const { manager, bus, trace } = setup(initial);
    bus.on('act2:qiming-case-reviewed', ({ caseId }) => trace.push(caseId));
    bus.on('act2:qiming-cases-confirmed', () => trace.push('confirmed'));
    expect(manager.reviewAct2QimingCase('huang', [common, 'PAGE_A2_T06_008'], conclusion)).toBe('recorded');
    const finish = () => manager.reviewAct2QimingCase('zhong', ['PAGE_A2_T06_009', common], conclusion);
    expect(finish()).toBe('recorded');
    expect(finish()).toBe('already-recorded');
    expect(trace).toEqual([
      'publish', 'persist', 'huang',
      'publish', 'persist', 'zhong', 'confirmed', 'FLAG_A2_OTHER_CASES_ABNORMAL', 'NOTE_A2_T06_004',
    ]);
  });

  it('distinguishes replay, import and reset even with a deferred edit pending', () => {
    vi.useFakeTimers();
    const { manager, trace } = setup();
    const original = manager.exportSave();
    manager.setNotepadUserText('pending');
    expect(manager.importSave('{')).toEqual({ ok: false, reason: 'invalid-file' });
    expect(manager.importSave(original).ok).toBe(true);
    expect(trace).toEqual(['publish', 'saving', 'publish', 'saved', 'persist', 'import']);
    trace.length = 0;
    expect(manager.replayChapter(1)).toEqual({ ok: true });
    expect(manager.resetProgress()).toBe(true);
    vi.advanceTimersByTime(400);
    window.dispatchEvent(new Event('pagehide'));
    expect(trace).toEqual(['publish', 'persist', 'publish', 'reset', 'persist']);
  });
});
