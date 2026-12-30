import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultState } from '../../core/defaultState';
import { EventBus } from '../../core/eventBus';
import { StateManager } from '../../core/stateManager';
import { libraryPagesByVolumeId, librarySections, libraryTargetPageId, libraryVolumes } from '../../data/act2LibraryData';
import { getPendingStoryTransition } from '../../data/storyTransitionData';
import { isLibraryVolumePullable, LibraryResearch } from './LibraryResearch';

const CORRECT_SECTION = 'SECTION_A2_T03_009';
const WRONG_SECTION = 'SECTION_A2_T03_001';
const TARGET_VOLUME = 'VOLUME_A2_T03_002';
const GEOGRAPHY_VOLUME = 'VOLUME_A2_T03_001';

describe('LibraryResearch (act2 T03)', () => {
  let container: HTMLDivElement;
  let root: Root;
  let manager: StateManager;

  const setup = async (
    stage: 'library' | 'inactive' = 'library',
    onReturnToDesktop?: () => void,
    lockedVolumeIds?: readonly string[],
  ) => {
    const state = createDefaultState();
    state.modules.act2Research.stage = stage;
    const bus = new EventBus();
    manager = new StateManager(bus, state);
    await act(async () => {
      root.render(
        <LibraryResearch manager={manager} onReturnToDesktop={onReturnToDesktop} lockedVolumeIds={lockedVolumeIds} />,
      );
    });
  };

  const pick = <T extends Element>(selector: string) => container.querySelector<T>(selector);
  const click = async (element: Element | null) => {
    expect(element).not.toBeNull();
    await act(async () => { (element as HTMLButtonElement).click(); });
  };
  const libraryState = () => manager.getState().modules.act2Research.library;
  const flags = () => manager.getState().game.flags;
  const enterShelf = async () => {
    if (pick('.act2-library__consult')) await click(pick('.act2-library__consult'));
  };

  const reachTargetPage = async () => {
    await enterShelf();
    await click(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`));
    await click(pick('.act2-library__next'));
    const bumuzhiRow = [...container.querySelectorAll<HTMLButtonElement>('[data-toc-target="bumuzhi"]')][0];
    expect(bumuzhiRow).toBeTruthy();
    await click(bumuzhiRow);
    expect(libraryState().currentPageId).toBe(libraryTargetPageId);
  };

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => true,
    }));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('only renders inside the library stage and writes FLAG_A2_LIBRARY_ENTERED once', async () => {
    await setup('inactive');
    expect(container.innerHTML).toBe('');
    expect(flags().FLAG_A2_LIBRARY_ENTERED).toBeUndefined();

    await setup('library');
    expect(container.querySelector('.act2-library')).not.toBeNull();
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('panorama');
    expect(flags().FLAG_A2_LIBRARY_ENTERED).toBe(true);
    expect(libraryState().visitedSectionIds).toEqual([]);
  });

  it('keeps keyboard navigation inside the current layer, including after closing a volume', async () => {
    await setup();
    await enterShelf();
    expect(document.activeElement).toBe(pick('.act2-library__tab'));
    await click(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`));
    expect(document.activeElement).toBe(pick('.act2-library__reader-stage'));
    const escape = () => act(async () => {
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await escape();
    expect(document.activeElement).toBe(pick(`[data-section-id="${CORRECT_SECTION}"]`));
    await escape();
    expect(document.activeElement).toBe(pick('.act2-library__consult'));
  });

  it('zooms from the single consult shelf into a nine-bay shelf and returns on leave', async () => {
    await setup();
    expect(pick('.act2-library__consult')).not.toBeNull();
    expect(pick('.act2-library__tab')).toBeNull();
    await enterShelf();
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('shelf');
    expect(container.querySelectorAll('.act2-library__tab')).toHaveLength(librarySections.length);
    expect(container.querySelectorAll('.act2-library__bay-cavity')).toHaveLength(librarySections.length);
    expect(container.querySelectorAll('[data-shelf-entry-id]')).toHaveLength(libraryVolumes.length);
    expect(container.querySelectorAll('.act2-library__bay--empty')).toHaveLength(librarySections.length - libraryVolumes.length);
    expect(container.querySelectorAll('.act2-library__filler')).toHaveLength(0);
    expect(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`)?.className).toContain('act2-library__spine--legend');
    expect(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`)?.className).toContain('act2-library__spine--pullable');
    expect(pick(`[data-shelf-entry-id="${GEOGRAPHY_VOLUME}"]`)?.className).not.toContain('act2-library__spine--legend');
    await click(pick('.act2-library__leave'));
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('panorama');
    expect(pick('.act2-library__consult')).not.toBeNull();
  });

  it('explains empty bays and opens a matching volume only on request', async () => {
    await setup();
    await enterShelf();
    const empty = librarySections.find((section) => !libraryVolumes.some((book) => book.sectionId === section.id))!;
    await click(pick(`[data-section-id="${empty.id}"]`));
    expect(pick('.act2-library__catalog-preview')?.textContent).toContain(empty.summary);
    expect(pick('.act2-library__catalog-preview')?.textContent).toContain('此架暂无');
    expect(pick('.act2-library__pull')).toBeNull();
    await click(pick(`[data-section-id="${CORRECT_SECTION}"]`));
    expect(libraryState().openedVolumeIds).toEqual([]);
    expect(pick('.act2-library__pull')?.textContent).toContain('桐岫县风土志');
    await click(pick('.act2-library__pull'));
    expect(libraryState().openedVolumeIds).toEqual([TARGET_VOLUME]);
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('reader');
  });

  it('keeps every catalog tab visually identical and reserves gilt only for the 风土志 spine', async () => {
    await setup();
    await enterShelf();
    expect(container.querySelector('.act2-library__tab--gilt')).toBeNull();
    const tabs = [...container.querySelectorAll('.act2-library__tab')];
    expect(tabs).toHaveLength(librarySections.length);
    const tabClasses = new Set(tabs.map((tab) => [...tab.classList].sort().join(' ')));
    expect(tabClasses.size).toBe(1);
    expect(container.querySelectorAll('.act2-library__spine--legend')).toHaveLength(1);
    expect(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`)?.className).toContain('act2-library__spine--legend');
  });

  it('lets the player pull a spine, flip pages, and close back to the shelf', async () => {
    await setup();
    await enterShelf();
    await click(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`));
    expect(libraryState().openedVolumeIds).toEqual([TARGET_VOLUME]);
    expect(libraryState().visitedSectionIds).toContain(CORRECT_SECTION);
    expect(flags().FLAG_A2_LOCAL_GAZETTE_FOUND).toBe(true);
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('reader');
    expect(pick('.act2-library__page')?.getAttribute('data-page-id')).toBe('PAGE_A2_T03_003');
    expect(pick('.act2-library__book-title')?.textContent).toBe('桐岫县风土志');
    expect(pick('.act2-library__page-indicator')?.textContent).toBe('');
    expect(pick('[aria-label="翻到下一页（页角）"]')).not.toBeNull();

    await click(pick('[aria-label="翻到下一页（页角）"]'));
    expect(libraryState().currentPageId).toBe('PAGE_A2_T03_004');
    expect(pick('.act2-library__book-heading')?.textContent).toBe('本卷目次');
    await click(pick('.act2-library__close-reader'));
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('shelf');
    expect(pick('.act2-library__spine')).not.toBeNull();
    expect(pick('.act2-library__consult')).toBeNull();
    expect(pick('.act2-library__page')).toBeNull();
  });

  it('keeps a locked spine recessed, unpullable, and free of body text', async () => {
    expect(isLibraryVolumePullable(TARGET_VOLUME)).toBe(true);
    expect(isLibraryVolumePullable(TARGET_VOLUME, [TARGET_VOLUME])).toBe(false);
    await setup('library', undefined, [TARGET_VOLUME]);
    await enterShelf();
    const locked = pick<HTMLButtonElement>(`[data-shelf-entry-id="${TARGET_VOLUME}"]`);
    expect(locked?.className).toContain('act2-library__spine--locked');
    expect(locked?.disabled).toBe(true);
    expect(locked?.textContent).toContain('桐岫县风土志');
    expect(locked?.textContent).not.toContain('补母');
    expect(container.textContent).not.toContain('缺什么，就用某种东西补什么。');
    await click(pick(`[data-section-id="${CORRECT_SECTION}"]`));
    expect(pick('.act2-library__catalog-preview')?.textContent).toContain('暂未开放');
    expect(pick('.act2-library__pull')).toBeNull();
    await click(locked);
    expect(libraryState().openedVolumeIds).toEqual([]);
    expect(libraryState().currentPageId).toBeNull();
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('shelf');
    expect(pick('.act2-library__page')).toBeNull();

    const openable = pick<HTMLButtonElement>(`[data-shelf-entry-id="${GEOGRAPHY_VOLUME}"]`);
    expect(openable?.disabled).toBe(false);
    expect(openable?.className).not.toContain('act2-library__spine--locked');
  });

  it('changes the bound book only when the paper crosses the gutter and cancels on close', async () => {
    await setup();
    await reachTargetPage();
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(416);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(450);

    const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
    const animations: { onfinish: (() => void) | null; cancel: ReturnType<typeof vi.fn> }[] = [];
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: () => {
      const animation = { onfinish: null, cancel: vi.fn() };
      animations.push(animation);
      return animation;
    } });
    try {
      await click(pick('[aria-label="翻到下一页（页角）"]'));
      expect(pick('[data-turn-direction="next"]')).not.toBeNull();
      expect(pick('.act2-library__turn-layer')?.hasAttribute('inert')).toBe(true);
      expect(manager.getState().modules.act2Research.stage).toBe('library');
      await click(pick('[aria-label="翻到下一页（页角）"]'));
      expect(animations).toHaveLength(1);
      await act(async () => { animations[0].onfinish?.(); });
      expect(manager.getState().modules.act2Research.stage).toBe('tales');
      expect(pick('[data-endmatter-index="0"]')).not.toBeNull();
      expect(animations).toHaveLength(2);
      await act(async () => { animations[1].onfinish?.(); });
      expect(pick('.act2-library__turn-leaf')).toBeNull();

      await click(pick('[aria-label="翻到上一页（页角）"]'));
      expect(pick('[data-turn-direction="prev"]')).not.toBeNull();
      await click(pick('.act2-library__close-reader'));
      expect(animations[2].cancel).toHaveBeenCalledOnce();
      expect(pick('.act2-library__turn-leaf')).toBeNull();
    } finally {
      if (originalAnimate) Object.defineProperty(HTMLElement.prototype, 'animate', originalAnimate);
      else Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    }
  });

  it('skips zoom motion when reduced motion is preferred', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => true,
    }));
    await setup();
    expect(pick('.act2-library')?.className).toContain('act2-library--reduced');
    await enterShelf();
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('shelf');
    expect(pick('.act2-library')?.className).not.toContain('act2-library--zoom-in');
    await click(pick(`[data-shelf-entry-id="${GEOGRAPHY_VOLUME}"]`));
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('reader');
    expect(pick('.act2-library')?.className).not.toContain('act2-library--zoom-in');
    await click(pick('[aria-label="翻到下一页（页角）"]'));
    expect(pick('.act2-library__turn-leaf')).toBeNull();
    await click(pick('.act2-library__close-reader'));
    await click(pick('.act2-library__leave'));
    expect(pick('.act2-library')?.getAttribute('data-library-view')).toBe('panorama');
    expect(pick('.act2-library')?.className).not.toContain('act2-library--zoom-out');
  });

  it('matches one-page and multi-page reader guidance to the current page controls', async () => {
    await setup();
    await enterShelf();
    const onePageVolume = libraryVolumes.find((volume) => (libraryPagesByVolumeId.get(volume.id)?.length ?? 0) === 1);
    expect(onePageVolume).toBeDefined();
    await click(pick(`[data-shelf-entry-id="${onePageVolume!.id}"]`));
    expect(pick('.act2-library__reader-instruction')?.textContent).toBe('当前卷册只有一页，已经读到末页。可以回到目录或选择另一册。');
    expect(pick<HTMLButtonElement>('[aria-label="翻到上一页（页角）"]')?.disabled).toBe(true);
    expect(pick<HTMLButtonElement>('[aria-label="翻到下一页（页角）"]')?.disabled).toBe(true);

    await click(pick('.act2-library__close-reader'));
    await reachTargetPage();
    expect(pick('.act2-library__page-indicator')?.textContent).toContain('第 3–4 页 / 共 13 页');
    expect(pick('.act2-library__reader-instruction')?.textContent).toContain('三篇志异可从页边夹签打开');
    expect(pick<HTMLButtonElement>('[aria-label="翻到上一页（页角）"]')?.disabled).toBe(false);
    expect(pick<HTMLButtonElement>('[aria-label="翻到下一页（页角）"]')?.disabled).toBe(false);
  });

  it('shows only the ordinary catalog visit for a wrong section without advancing', async () => {
    await setup();
    await enterShelf();
    await click(pick(`[data-section-id="${WRONG_SECTION}"]`));

    expect(libraryState().visitedSectionIds).toEqual([WRONG_SECTION]);
    expect(flags().FLAG_A2_LOCAL_GAZETTE_FOUND).toBeUndefined();
    expect(pick(`[data-section-id="${WRONG_SECTION}"]`)?.getAttribute('aria-pressed')).toBe('true');
    expect(pick<HTMLButtonElement>(`[data-shelf-entry-id="${TARGET_VOLUME}"]`)?.disabled).toBe(false);
  });

  it('narrows via the correct section, opens the volume and turns pages to reach the gazette', async () => {
    await setup();
    await enterShelf();
    await click(pick(`[data-section-id="${CORRECT_SECTION}"]`));
    expect(flags().FLAG_A2_LOCAL_GAZETTE_FOUND).toBe(true);
    expect(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`)).not.toBeNull();

    await click(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`));
    expect(libraryState().openedVolumeIds).toEqual([TARGET_VOLUME]);

    await click(pick('[aria-label="翻到下一页（页角）"]'));
    expect(flags().FLAG_A2_BUMUZHI_FOUND).toBeUndefined();
    expect(libraryState().currentPageId).toBe('PAGE_A2_T03_004');

    await click(pick('[data-toc-target="bumuzhi"]'));
    expect(libraryState().currentPageId).toBe(libraryTargetPageId);
    expect(flags().FLAG_A2_BUMUZHI_FOUND).toBe(true);
    expect(flags().FLAG_A2_BUMU_RULE_BASIC_KNOWN).toBe(true);
    expect(pick('.act2-library__inpage-excerpt')?.textContent).toBe('记入调查笔记');
    await click(pick('.act2-library__inpage-excerpt'));
    expect(libraryState().excerptedEntryIds).toEqual(['ENTRY_A2_T03_001']);
    expect(pick('.act2-library__excerpt-drawer')).toBeNull();
    expect(manager.getState().modules.notepad.autoEntryIds).toContain('NOTE_A2_T03_001');
  });

  it('requires sequential page turns and never exposes a control that jumps to the gazette page', async () => {
    await setup();
    await enterShelf();
    await click(pick(`[data-section-id="${CORRECT_SECTION}"]`));
    await click(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`));
    expect(libraryState().currentPageId).toBe('PAGE_A2_T03_003');

    expect(pick('.act2-library__leaves')).toBeNull();
    expect(
      container.querySelectorAll('button[data-page-id], a[data-page-id], [role="button"][data-page-id], [tabindex][data-page-id]'),
    ).toHaveLength(0);
    expect(pick('.act2-library__page')?.getAttribute('data-page-id')).toBe('PAGE_A2_T03_003');
    expect(pick('.act2-library__page-indicator')?.textContent).toBe('');

    await click(pick('[aria-label="翻到下一页（页角）"]'));
    expect(libraryState().currentPageId).toBe('PAGE_A2_T03_004');
    expect(flags().FLAG_A2_BUMUZHI_FOUND).toBeUndefined();

    await click(pick('[aria-label="翻到下一页（页角）"]'));
    expect(pick('.act2-library__page')?.getAttribute('data-missing-id')).toBe('suishi');
    expect(libraryState().currentPageId).toBe('PAGE_A2_T03_004');
    expect(flags().FLAG_A2_BUMUZHI_FOUND).toBeUndefined();
    expect(pick('.act2-library__page-indicator')?.textContent).toBe('第 1–2 页 / 共 13 页');
    expect(container.textContent).toContain('本卷阙');

    await click(pick('[aria-label="翻到下一页（页角）"]'));
    expect(libraryState().currentPageId).toBe(libraryTargetPageId);
    expect(flags().FLAG_A2_BUMUZHI_FOUND).toBe(true);

    expect(pick('.act2-library__page')?.getAttribute('data-page-id')).toBe(libraryTargetPageId);
    expect(pick('.act2-library__page-indicator')?.textContent).toBe('第 3–4 页 / 共 13 页');

    expect(pick<HTMLButtonElement>('[aria-label="翻到下一页（页角）"]')?.disabled).toBe(false);
    expect(pick('.act2-library__book')?.textContent).toContain('乡人岁时以新谷');
  });

  it('toggles the bookmark for the current page only', async () => {
    await setup();
    await reachTargetPage();
    const bookmark = pick<HTMLButtonElement>('.act2-library__bookmark');
    expect(bookmark?.getAttribute('aria-pressed')).toBe('false');

    await click(bookmark);
    expect(libraryState().bookmarkedPageIds).toEqual([libraryTargetPageId]);
    expect(pick('.act2-library__bookmark')?.getAttribute('aria-pressed')).toBe('true');

    await click(pick('.act2-library__bookmark'));
    expect(libraryState().bookmarkedPageIds).toEqual([]);
    expect(pick('.act2-library__bookmark')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('clamps the zoom to its documented bounds', async () => {
    await setup();
    await reachTargetPage();
    expect(pick<HTMLButtonElement>('.act2-library__zoom-out')?.disabled).toBe(true);
    expect(pick('.act2-library__zoom-value')?.textContent).toBe('×1.00');

    for (let index = 0; index < 4; index += 1) await click(pick('.act2-library__zoom-in'));
    expect(pick('.act2-library__zoom-value')?.textContent).toBe('×2.00');
    expect(pick<HTMLButtonElement>('.act2-library__zoom-in')?.disabled).toBe(true);

    await click(pick('.act2-library__zoom-in'));
    expect(pick('.act2-library__zoom-value')?.textContent).toBe('×2.00');

    for (let index = 0; index < 4; index += 1) await click(pick('.act2-library__zoom-out'));
    expect(pick('.act2-library__zoom-value')?.textContent).toBe('×1.00');
    expect(pick<HTMLButtonElement>('.act2-library__zoom-out')?.disabled).toBe(true);
  });

  it('records the target page to the existing note in one click and keeps optional keywords separate', async () => {
    await setup();
    await reachTargetPage();
    expect(flags().FLAG_A2_BUMUZHI_FOUND).toBe(true);
    expect(flags().FLAG_A2_BUMU_RULE_BASIC_KNOWN).toBe(true);
    expect(manager.getState().modules.notepad.autoEntryIds).toContain('NOTE_A2_T03_001');
    expect(libraryState().excerptedEntryIds).toEqual([]);
    expect(pick('.act2-library__inpage-excerpt')?.textContent).toBe('记入调查笔记');
    expect(pick('.act2-library__excerpt-drawer')).toBeNull();
    expect(pick('.act2-library__afterword')).toBeNull();
    expect(pick('[data-action-id="A2_T03_TO_TALES"]')).toBeNull();

    await click(pick('.act2-library__inpage-excerpt'));
    expect(libraryState().currentPageId).toBe(libraryTargetPageId);
    expect(libraryState().excerptedEntryIds).toEqual(['ENTRY_A2_T03_001']);
    expect(pick('.act2-library__inpage-excerpt')?.textContent).toBe('✓ 已记录');
    expect(pick<HTMLButtonElement>('.act2-library__inpage-excerpt')?.disabled).toBe(true);
    expect(pick('.act2-library__excerpt-drawer')).toBeNull();

    await click(pick('.act2-library__notes-tool'));
    expect(pick('.act2-library__excerpt-drawer')).not.toBeNull();
    await click(pick('.act2-library__drawer-tab[aria-selected="false"]'));
    expect(pick('.act2-library__keyword-list')).not.toBeNull();
  });

  it('keeps the secondary note drawer save on the same page and closes the drawer', async () => {
    await setup();
    await reachTargetPage();
    await click(pick('.act2-library__notes-tool'));
    expect(pick('.act2-library__excerpt-button')?.textContent).toBe('摘录到调查笔记');
    await click(pick('.act2-library__excerpt-button'));
    expect(libraryState().excerptedEntryIds).toEqual(['ENTRY_A2_T03_001']);
    expect(libraryState().currentPageId).toBe(libraryTargetPageId);
    expect(pick('.act2-library__excerpt-drawer')).toBeNull();
    expect(pick('.act2-library__inpage-excerpt')?.textContent).toBe('✓ 已记录');
  });

  it('turns the target page directly into the same volume endmatter and acknowledges the T04 card', async () => {
    await setup();
    await reachTargetPage();
    expect(libraryState().excerptedEntryIds).toEqual([]);
    expect(pick('[data-action-id="A2_T03_TO_TALES"]')).toBeNull();

    await click(pick('[aria-label="翻到下一页（页角）"]'));
    expect(manager.getState().modules.act2Research.stage).toBe('tales');
    expect(pick('.act2-library__page')?.getAttribute('data-volume-id')).toBe(TARGET_VOLUME);
    expect(pick('.act2-library__page')?.getAttribute('data-endmatter-index')).toBe('0');
    expect(container.textContent).toContain('卷末 · 乡录残页');
    expect(manager.getState().modules.storyTransitions.seenIds).toContain('TRANSITION_A2_T04');
    expect(getPendingStoryTransition(manager.getState())).toBeNull();
    expect(pick('[data-action-id="A2_T03_TO_TALES"]')).toBeNull();
  });

  it('exposes an explicit return-to-desktop callback', async () => {
    const onReturnToDesktop = vi.fn();
    await setup('library', onReturnToDesktop);
    await click(pick('.investigation-shell__exit'));
    expect(onReturnToDesktop).toHaveBeenCalledTimes(1);
  });

  it('opens and records the target page when a player follows a premature 卷末 entry', async () => {
    await setup();
    await enterShelf();
    await click(pick(`[data-shelf-entry-id="${TARGET_VOLUME}"]`));
    await click(pick('.act2-library__next'));
    const notes = [...container.querySelectorAll('.act2-library__toc-note')];
    expect(notes).toHaveLength(1);
    expect(notes[0]?.textContent).toBe('圈出三篇，读完补母志后可翻');
    expect(pick('[data-tale-toc="TALE_A2_T04_001"] .act2-library__toc-arrow')).toBeNull();
    await click(pick('[data-tale-toc="TALE_A2_T04_001"]'));
    expect(pick('.act2-library__book')?.textContent).toContain('县西鸡公岭');
    expect(pick('.act2-library__toc-toast')?.textContent).toContain('再从夹签选一篇');
    expect(libraryState().currentPageId).toBe(libraryTargetPageId);
    expect(manager.getState().modules.act2Research.stage).toBe('library');
    expect(flags().FLAG_A2_TALE_01_READ).not.toBe(true);
    expect(flags().FLAG_A2_BUMUZHI_FOUND).toBe(true);
    expect(flags().FLAG_A2_HEIBUMU_NAME_SOLVED).toBe(true);
    expect(manager.getState().modules.act2Research.tales.readTaleIds).toEqual([]);
    await click(pick('[data-action-id="A2_T03_OPEN_ENDMATTER"]'));
    expect(container.querySelectorAll('.act2-library__book-page--endmatter-index [data-tale-toc]')).toHaveLength(3);
  });

  it('jumps from the main contents and can return to the source without losing the tale position in the index', async () => {
    await setup();
    await reachTargetPage();
    expect(container.querySelector('.act2-library__toc-note')).toBeNull();
    await click(pick('.act2-library__to-catalog'));
    expect(pick('.act2-library__page')?.getAttribute('data-page-id')).toBe('PAGE_A2_T03_004');
    expect(container.querySelector('.act2-library__toc-note')).toBeNull();
    await click(pick('[data-tale-toc="TALE_A2_T04_001"]'));
    expect(container.querySelector('[data-tale-id="TALE_A2_T04_001"]')).not.toBeNull();
    expect(flags().FLAG_A2_TALE_01_READ).not.toBe(true);
    const backToSource = [...container.querySelectorAll('button')].find((button) => button.textContent === '回《补母志》');
    await click(backToSource ?? null);
    expect(pick('.act2-library__page')?.getAttribute('data-page-id')).toBe(libraryTargetPageId);
    expect(manager.getState().modules.act2Research.stage).toBe('tales');
  });

  const finishCurrentTaleChunks = async () => {
    for (let step = 0; step < 16; step += 1) {
      const labels = [...document.querySelectorAll('.act2-library__tale-cont')].map((node) => node.textContent ?? '');
      if (labels.length === 0) return;
      if (labels.some((label) => {
        const match = label.match(/续 (\d+)\/(\d+)/);
        return Boolean(match && match[1] === match[2]);
      })) return;
      const next = pick<HTMLButtonElement>('[aria-label="翻到下一页（页角）"]');
      if (!next || next.disabled) return;
      await click(next);
    }
  };

  it('shows 做出判断 only after all three tales have been read to their last chunk', async () => {
    await setup();
    await reachTargetPage();
    await click(pick('.act2-library__to-catalog'));
    await click(pick('[data-tale-toc="TALE_A2_T04_001"]'));
    await finishCurrentTaleChunks();
    await click(pick('.act2-library__to-catalog'));
    await click(pick('[data-tale-toc="TALE_A2_T04_002"]'));
    await finishCurrentTaleChunks();
    expect(pick('[data-action-id="A2_T04_OPEN_JUDGMENT"]')).toBeNull();
    await click(pick('.act2-library__to-catalog'));
    await click(pick('[data-tale-toc="TALE_A2_T04_003"]'));
    expect(pick('[data-action-id="A2_T04_OPEN_JUDGMENT"]')).toBeNull();
    await finishCurrentTaleChunks();
    expect(pick('[data-action-id="A2_T04_OPEN_JUDGMENT"]')?.textContent).toBe('做出判断');
    expect(pick('[data-action-id="A2_T04_TO_SCHOOL"]')).toBeNull();
    await click(pick('[data-action-id="A2_T04_OPEN_JUDGMENT"]'));
    expect(pick('.act2-library__judgment-drawer')).not.toBeNull();
  });

  it('opens an old tales-stage save at the 卷末 divider', async () => {
    const state = createDefaultState();
    state.modules.act2Research.stage = 'tales';
    state.game.flags.FLAG_A2_BUMU_RULE_BASIC_KNOWN = true;
    manager = new StateManager(new EventBus(), state);
    await act(async () => {
      root.render(<LibraryResearch manager={manager} />);
    });
    expect(pick('.act2-library')).not.toBeNull();
    expect(container.textContent).toContain('卷末 · 乡录残页');
    expect(pick('.act2-library__page')?.getAttribute('data-endmatter-index')).toBe('0');
  });
});
