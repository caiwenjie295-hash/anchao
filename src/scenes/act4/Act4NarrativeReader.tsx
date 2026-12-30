import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { stateManager, type StateManager } from '../../core/stateManager';
import { useAppSelector } from '../../core/hooks/useAppSelector';
import { equalAct4ReaderSnapshot, selectAct4ReaderSnapshot } from '../../core/store/selectors';
import { act4NarrativeSections, act4NarrativeEnding, type Act4NarrativeActionId, type Act4NarrativeBlock } from '../../data/narrative/act4Narrative';
import { Act4Desk, DeskInbox, DeskLogin } from './desk/Act4Desk';
import { Act4Escape } from './escape/Act4Escape';
import { EscapeWalk } from './escape/EscapeWalk';
import { readingBeats } from './cinema/readingBeats';
import { useCinemaTransport } from './cinema/useCinemaTransport';
import { assetLoader } from '../../core/assetLoader';
import { act4NarrativeActionsSatisfied, type ActiveAct4NarrativeStage } from '../../story/act4/narrativePolicy';
import { InvestigationShell } from '../../components/investigation/InvestigationShell';
import type { InvestigationAction } from '../../components/investigation/types';
import {
  act4PagePresentation,
  act4PresentationKind,
  act4PrivateBlogPosts,
  type Act4TextSegment,
} from '../../data/narrative/act4Presentation';
import { act4ReadingSpaceKey, sanitizeAct4ReadingPosition } from '../../core/readingPosition';
import { act4IllustrationDetailAssetIdForSource } from '../../data/narrative/act4IllustrationDetails';
import { getUiPreferences, setAct4ReadingPosition, subscribeUiPreferences } from '../../core/uiPreferences';
import { Act4PrivateBlog } from './Act4PrivateBlog';
import { runAct4ViewTransition as transitionAct4View } from '../../components/transition/sceneTransition';
import { blockedReason } from './reader/readerModel';
import { usePrivateBlogBookmarks } from './reader/blogPreferences';
import { useAct4ReaderSession } from './reader/useAct4ReaderSession';
import { Act4ReaderPager } from './reader/Act4ReaderPager';
import { Act4ReaderCover } from './reader/Act4ReaderCover';
import { Act4ReaderIllustrationDialog } from './reader/Act4ReaderIllustrationDialog';
import { Act4ReaderStoryBody } from './reader/Act4ReaderStoryBody';
import { Act4ReaderReviewPanels } from './reader/Act4ReaderReviewPanels';
import { advanceReaderStage } from './reader/stageActions';
import { migrateReaderLayoutPreferences, readerPagesForStoredPosition, storedReaderPageIndex } from './reader/layoutPreferences';
import { deriveReaderVisibility } from './reader/readerVisibility';
import {
  act4ReaderBlockProgress,
  getAct4ReaderProgressSnapshot,
  markAct4ReaderPageDisplayed,
  revealAct4ReaderEnding,
} from './reader/readerProgress';
import '../../act4/act4.css';

const perspectiveLabel = (perspective: 'investigator' | 'wangao') => perspective === 'wangao'
  ? '王澳当时的亲历'
  : '主角与小月的调查';

function Act4NarrativeReaderView({ manager = stateManager, onExit }: { manager?: StateManager; onExit: () => void }) {
  const selectedState = useAppSelector(manager, selectAct4ReaderSnapshot, equalAct4ReaderSnapshot);
  const state = selectedState.act4;
  const isComplete = selectedState.complete;
  const currentStage = state.stage;
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomedIllustration, setZoomedIllustration] = useState<{ assetId?: string; alt: string } | null>(null);
  const [failedIllustrationAssetId, setFailedIllustrationAssetId] = useState<string | undefined>();

  const [endingRecapExpanded, setEndingRecapExpanded] = useState(false);
  const [privateBlogOpen, setPrivateBlogOpen] = useState(false);
  const [, setReaderProgressRevision] = useState(0);
  const { bookmarkedDates: bookmarkedBlogDates, toggleBookmark } = usePrivateBlogBookmarks();
  const uiPreferences = useSyncExternalStore(subscribeUiPreferences, getUiPreferences, getUiPreferences);
  const readerProgress = getAct4ReaderProgressSnapshot();
  const readerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const zoomButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const continueClickLockRef = useRef(false);
  const layoutMigrationStartedRef = useRef(false);
  const { reviewStage, reviewing, openReview, returnToCurrent, skipPageAutoScrollRef } = useAct4ReaderSession(readerRef, currentStage, transitionAct4View);
  const actions = state.completedNarrativeActionIds;
  const hasAction = (actionId: string | undefined) => actionId !== undefined && actions.includes(actionId as typeof actions[number]);

  const section = act4NarrativeSections.find((item) => item.stage === (reviewStage ?? currentStage)) ?? act4NarrativeSections[0]!;
  const stage = section?.stage ?? 'T01';
  const privateBlogView = stage === 'T03' && privateBlogOpen;
  const readingSpaceKey = act4ReadingSpaceKey(stage, reviewing ? 'review' : 'current') ?? `${stage}:current`;
  const storedReadingPosition = uiPreferences.act4Reading[readingSpaceKey];
  const pagesForBlock = (block: Act4NarrativeBlock) => readerPagesForStoredPosition(readingSpaceKey, stage, block);
  const storedPageIndex = (block: Act4NarrativeBlock, pages: readonly Act4TextSegment[]) => {
    const requested = storedReadingPosition?.pageIndexByBlock[block.id] ?? 0;
    return storedReaderPageIndex(stage, block, pages, requested);
  };

  useLayoutEffect(() => {
    if (layoutMigrationStartedRef.current) return;
    layoutMigrationStartedRef.current = true;
    migrateReaderLayoutPreferences();
  }, []);

  const focusPrivateBlog = () => {
    const stream = readerRef.current?.querySelector<HTMLElement>('.a4-private-blog__feed');
    const scene = readerRef.current?.closest<HTMLElement>('.investigation-shell__scene');
    if (!stream || !scene) return;
    stream.focus({ preventScroll: true });
    scene.scrollTop += stream.getBoundingClientRect().top - scene.getBoundingClientRect().top - 18;
  };

  const togglePrivateBlog = (open: boolean) => transitionAct4View(() => setPrivateBlogOpen(open));

  function continueCurrentSection(expectedStage: ActiveAct4NarrativeStage): void {
    if (continueClickLockRef.current) return;
    continueClickLockRef.current = true;
    window.setTimeout(() => { continueClickLockRef.current = false; }, 500);
    advanceReaderStage(manager, expectedStage, transitionAct4View);
  }

  useLayoutEffect(() => {
    if (skipPageAutoScrollRef.current) {
      skipPageAutoScrollRef.current = false;
      return;
    }
    const page = readerRef.current?.querySelector<HTMLElement>('.a4-reader__segment[data-reader-active="true"], .a4-reader__cover[data-reader-active="true"]');
    const scene = readerRef.current?.closest<HTMLElement>('.investigation-shell__scene');
    if (!page || !scene) return;
    page.focus({ preventScroll: true });
    if (page.closest('[data-film="true"], .a4-desk')) {
      scene.scrollTop = 0;
      return;
    }
    const pageRect = page.getBoundingClientRect();
    const sceneRect = scene.getBoundingClientRect();
    scene.scrollTop += pageRect.top - sceneRect.top - 18;
  }, [uiPreferences, reviewStage, state.stage]);

  useLayoutEffect(() => {
    if (stage !== 'T03') return;
    const target = readerRef.current?.querySelector<HTMLElement>(privateBlogOpen ? '.a4-private-blog' : '.a4-private-blog-gateway');
    target?.focus({ preventScroll: true });
    const scene = readerRef.current?.closest<HTMLElement>('.investigation-shell__scene');
    if (target && scene) scene.scrollTop += target.getBoundingClientRect().top - scene.getBoundingClientRect().top - 18;
  }, [privateBlogOpen, stage]);

  useEffect(() => {
    if (!zoomOpen) return;
    const shell = readerRef.current?.closest<HTMLElement>('.investigation-shell');
    returnFocusRef.current = zoomButtonRef.current;
    shell?.setAttribute('inert', '');
    dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return () => {
      shell?.removeAttribute('inert');
      window.requestAnimationFrame(() => returnFocusRef.current?.focus());
    };
  }, [zoomOpen]);
  useEffect(() => {
    if (state.stage === 'T10' && state.completedNarrativeSectionIds.includes('A4_READ_T10') && isComplete) setEndingRecapExpanded(true);
  }, [state.completedNarrativeSectionIds, state.stage, isComplete]);
  const presentationKind = act4PresentationKind(stage);
  const isWangaoMemory = ['T05', 'T06', 'T07', 'T08', 'T09'].includes(stage);
  const primaryBlock = section.blocks.find((block) => block.id === `${stage}_ORIGINAL`)
    ?? section.blocks.find((block) => block.kind === 'novel-excerpt');
  const primaryPages = primaryBlock
    ? pagesForBlock(primaryBlock).filter((item) => item.role === 'page' || item.role === 'whole')
    : [];
  const primaryPageIndex = primaryBlock && primaryPages.length
    ? storedPageIndex(primaryBlock, primaryPages)
    : 0;
  const primaryPage = primaryPages[primaryPageIndex];
  const t05RecapSentenceLimit = stage === 'T05' && primaryPage
    ? primaryPage.from < 8 ? 0 : primaryPage.from < 13 ? 1 : primaryPage.to >= 23 ? 3 : 2
    : stage === 'T05' ? 0 : undefined;
  const actionCompleted = act4NarrativeActionsSatisfied(stage, actions);
  const sectionCompleted = state.completedNarrativeSectionIds.includes(section.id);
  const t01ReactionAvailableForReview = reviewing && state.completedNarrativeSectionIds.includes('A4_READ_T01');
  const finalCompleted = stage === 'T10' && sectionCompleted && isComplete;
  const visibleBlocks = section.blocks.filter((block) => !block.revealAfterActionId || hasAction(block.revealAfterActionId));
  const needsCover = (block: Act4NarrativeBlock, pageIndex: number) =>
    stage === 'T01' && block.id === 'T01_ORIGINAL' && pageIndex === 0;
  const readingBounds = visibleBlocks.flatMap((block) => {
    const pages = pagesForBlock(block).filter((item) => item.role === 'page' || item.role === 'whole');
    if (!pages.length) return [];
    const coverKeys = pages.flatMap((page, pageIndex) => {
      if (!needsCover(block, pageIndex)) return [];
      const currentKey = `${stage}:${reviewing ? 'review' : 'current'}:${block.id}`;
      return [stage === 'T01' || stage === 'T10'
        ? `${currentKey}:cover`
        : `${currentKey}:${page.sceneId ?? block.id}:cover`];
    });
    return [{ blockId: block.id, pageCount: pages.length, coverKeys }];
  });
  const readingPosition = sanitizeAct4ReadingPosition(storedReadingPosition, readingBounds);
  const pageIndexByBlock = readingPosition.pageIndexByBlock;
  const openedCoverKeys = new Set(readingPosition.openedCoverKeys);
  const persistReadingPosition = (patch: Partial<typeof readingPosition>) => {
    setAct4ReadingPosition(readingSpaceKey, sanitizeAct4ReadingPosition({ ...readingPosition, ...patch }, readingBounds));
  };
  const markNotebookPageRead = (blockId: string, pageIndex: number) => {
    if (stage === 'T01' && !reviewing && blockId === 'T01_ORIGINAL') manager.readAct4NotebookPage(pageIndex + 1);
  };
  const performRevealAction = (actionId: Act4NarrativeActionId, blockId: string, action: () => void) => transitionAct4View(() => {
    action();
    if (!manager.getState().modules.act4.completedNarrativeActionIds.includes(actionId)) return;
    markAct4ReaderPageDisplayed(readingSpaceKey, blockId, 0);
    setAct4ReadingPosition(readingSpaceKey, {
      ...readingPosition,
      activeBlockId: blockId,
      pageIndexByBlock: { ...pageIndexByBlock, [blockId]: 0 },
    });
  });
  const pageTargets = visibleBlocks.flatMap((block) => {
    if (block.kind === 'adaptation-bridge') return [];
    const pages = pagesForBlock(block).filter((item) => item.role === 'page' || item.role === 'whole');
    if (!pages.length) return [];
    const pageIndex = storedPageIndex(block, pages);
    const page = pages[pageIndex];
    const currentKey = `${stage}:${reviewing ? 'review' : 'current'}:${block.id}`;
    const coverKey = stage === 'T01' || stage === 'T10'
      ? `${currentKey}:cover`
      : `${currentKey}:${page.sceneId ?? block.id}:cover`;
    const coverRequired = needsCover(block, pageIndex);
    const coverOpen = openedCoverKeys.has(coverKey);
    const progress = act4ReaderBlockProgress(readerProgress, readingSpaceKey, block.id);
    const tailHeldBack = pageIndex === pages.length - 1 && (
      (stage === 'T01' && block.id === 'T01_ORIGINAL' && !progress.endingRevealed && !t01ReactionAvailableForReview)
      || (stage === 'T02' && block.id === 'T02_ORIGINAL' && !hasAction('A4_T02_LOGIN_SUCCEEDED'))
    );
    return [{
      blockId: block.id,
      blockKind: block.kind,
      pages,
      pageIndex,
      page,
      coverKey,
      coverRequired,
      coverOpen,
      ...(tailHeldBack ? { displayedParagraphEnd: page.to } : {}),
    }];
  });
  const readingTargetTitle = (target: (typeof pageTargets)[number]) =>
    stage === 'T10' && target.blockId === 'T10_FINAL_MAIL'
      ? '最后一封邮件'
      : target.page.sceneLabel || target.page.label || '这一段';
  const rememberedBlockId = readingPosition.activeBlockId;
  const activeReadingTarget = pageTargets.find((target) => target.blockId === rememberedBlockId) ?? pageTargets.find((target) => target.blockId === `${stage}_ORIGINAL`) ?? pageTargets[0];
  const displayedPageIndexForTarget = (target: (typeof pageTargets)[number]) => {
    const storedHighWater = act4ReaderBlockProgress(readerProgress, readingSpaceKey, target.blockId).displayedPageIndex;
    const isDisplayedCurrentPage = activeReadingTarget?.blockId === target.blockId
      && !privateBlogView
      && (!target.coverRequired || target.coverOpen);
    return isDisplayedCurrentPage ? Math.max(storedHighWater, target.pageIndex) : storedHighWater;
  };
  const activePagePresentation = activeReadingTarget
    ? act4PagePresentation(stage, activeReadingTarget.pageIndex, activeReadingTarget.blockId, activeReadingTarget.page.label, activeReadingTarget.page.sceneIndex)
    : undefined;
  const readingNotebook = stage === 'T01' && activeReadingTarget?.blockId === 'T01_ORIGINAL';
  const readingFinalMail = stage === 'T10' && activeReadingTarget?.blockId === 'T10_FINAL_MAIL';
  const displayTitle = readingNotebook ? '小 A 的笔记' : readingFinalMail ? '最后一封邮件'
    : activePagePresentation?.title ?? activeReadingTarget?.page.sceneLabel
      ?? (activeReadingTarget?.page.label && !/^第\s*\d+\s*(页|段)$/.test(activeReadingTarget.page.label) ? activeReadingTarget.page.label : section.title);
  const displayPeriodLabel = activePagePresentation?.periodLabel ?? section.periodLabel;
  const activeReadingBlockIndex = activeReadingTarget ? visibleBlocks.findIndex((block) => block.id === activeReadingTarget.blockId) : -1;
  const nextReadingTarget = activeReadingTarget ? pageTargets.find((target) => visibleBlocks.findIndex((block) => block.id === target.blockId) === activeReadingBlockIndex + 1) : undefined;
  const activeBlockProgress = activeReadingTarget
    ? act4ReaderBlockProgress(readerProgress, readingSpaceKey, activeReadingTarget.blockId)
    : { displayedPageIndex: -1, endingRevealed: false };
  const t01ReactionPending = stage === 'T01'
    && !reviewing
    && activeReadingTarget?.blockId === 'T01_ORIGINAL'
    && activeReadingTarget.pageIndex === activeReadingTarget.pages.length - 1
    && displayedPageIndexForTarget(activeReadingTarget) >= activeReadingTarget.pages.length - 1
    && !activeBlockProgress.endingRevealed;
  const advanceInBroadcast = !reviewing && stage === 'T09' && activeReadingTarget?.blockId === 'T09_BROADCAST';

  const selectReadingPage = (target: NonNullable<typeof activeReadingTarget>, nextIndex: number) => {
    if (nextIndex < 0 || nextIndex >= target.pages.length) return;
    if (nextIndex > target.pageIndex && isFilm) {
      const nextKey = [readingSpaceKey, target.blockId, nextIndex].join('/');
      if (positions[nextKey]) setPositions((previous) => ({ ...previous, [nextKey]: 0 }));
    }
    markNotebookPageRead(target.blockId, nextIndex);
    const update = () => {
      markAct4ReaderPageDisplayed(readingSpaceKey, target.blockId, nextIndex);
      persistReadingPosition({
        activeBlockId: target.blockId,
        pageIndexByBlock: { ...pageIndexByBlock, [target.blockId]: nextIndex },
      });
    };
    if (target.pages[nextIndex]?.sceneId !== target.page.sceneId) transitionAct4View(update);
    else update();
  };

  useLayoutEffect(() => {
    if (!activeReadingTarget || privateBlogView) return;
    if (activeReadingTarget.coverRequired && !activeReadingTarget.coverOpen) return;
    const { blockId, pageIndex } = activeReadingTarget;
    markAct4ReaderPageDisplayed(readingSpaceKey, blockId, pageIndex);
  }, [
    activeReadingTarget?.blockId,
    activeReadingTarget?.pageIndex,
    activeReadingTarget?.coverRequired,
    activeReadingTarget?.coverOpen,
    privateBlogView,
    readingSpaceKey,
  ]);
  // One saved page can have several visual beats. The original page index stays authoritative.
  const activeBlock = visibleBlocks[activeReadingBlockIndex];
  const isFilm = ['T05', 'T06', 'T07', 'T08'].includes(stage) || activeBlock?.id === 'T10_AFTERMATH';
  const beats = isFilm && activeReadingTarget && activeBlock
    ? readingBeats(activeBlock.paragraphs.slice(activeReadingTarget.page.from, activeReadingTarget.page.to))
    : [];
  const beatKey = [readingSpaceKey, activeBlock?.id, activeReadingTarget?.pageIndex].join('/');
  const [positions, setPositions] = useState<Record<string, number>>({});
  const beat = Math.min(positions[beatKey] ?? 0, Math.max(0, beats.length - 1));
  const changeBeat = (index: number) => setPositions((previous) => ({ ...previous, [beatKey]: index }));
  const moreBeats = beat < beats.length - 1;
  const continueAction: InvestigationAction = moreBeats && activeReadingTarget ? {
    actionId: `A4_${stage}_NEXT_PAGE_${activeReadingTarget.blockId}_${activeReadingTarget.pageIndex + 1}_BEAT_${beat + 1}`,
    kind: 'memory', label: '继续阅读', state: 'ready', onActivate: () => changeBeat(beat + 1),
  } : stage === 'T03' && reviewing && privateBlogOpen
    ? {
      actionId: 'A4_RETURN_TO_CURRENT_PROGRESS', kind: 'return', label: '返回当前阅读进度', state: 'ready',
      onActivate: returnToCurrent,
    }
    : stage === 'T03'
      ? {
        actionId: 'A4_T03_VIEW_PRIVATE_BLOG', kind: 'memory', target: 'T03_ORIGINAL', label: '查看动态', state: 'ready',
        onActivate: () => {
          if (privateBlogOpen) focusPrivateBlog();
          else togglePrivateBlog(true);
        },
      }
    : activeReadingTarget && activeReadingTarget.coverRequired && !activeReadingTarget.coverOpen
      ? {
        actionId: `A4_${stage}_OPEN_COVER_${activeReadingTarget.blockId}_${activeReadingTarget.pageIndex + 1}`, kind: 'memory', target: activeReadingTarget.blockId,
        label: stage === 'T01' ? '翻开小 A 的笔记' : `开始阅读：${readingTargetTitle(activeReadingTarget)}`, state: 'ready',
        onActivate: () => {

          markNotebookPageRead(activeReadingTarget.blockId, activeReadingTarget.pageIndex);
          transitionAct4View(() => {
            markAct4ReaderPageDisplayed(readingSpaceKey, activeReadingTarget.blockId, activeReadingTarget.pageIndex);
            persistReadingPosition({
              activeBlockId: activeReadingTarget.blockId,
              pageIndexByBlock: { ...pageIndexByBlock, [activeReadingTarget.blockId]: activeReadingTarget.pageIndex },
              openedCoverKeys: [...new Set([...readingPosition.openedCoverKeys, activeReadingTarget.coverKey])],
            });
          });
        },
      }
      : activeReadingTarget && activeReadingTarget.pageIndex < activeReadingTarget.pages.length - 1
        ? {
          actionId: `A4_${stage}_NEXT_PAGE_${activeReadingTarget.blockId}_${activeReadingTarget.pageIndex + 1}`, kind: 'memory', target: activeReadingTarget.blockId,
          label: activeReadingTarget.pages[activeReadingTarget.pageIndex + 1]?.sceneId !== activeReadingTarget.page.sceneId
            ? '继续阅读'
            : '下一页', state: 'ready',
          onActivate: () => selectReadingPage(activeReadingTarget, activeReadingTarget.pageIndex + 1),
        }
    : activeReadingTarget && nextReadingTarget
      ? {
        actionId: `A4_${stage}_NEXT_BLOCK_${nextReadingTarget.blockId}`, kind: 'memory', target: nextReadingTarget.blockId,
        label: '继续阅读', state: 'ready',
        onActivate: () => {
          const nextTarget = pageTargets.find((target) => target.blockId === nextReadingTarget.blockId);
          transitionAct4View(() => {
            if (nextTarget) markAct4ReaderPageDisplayed(readingSpaceKey, nextTarget.blockId, nextTarget.pageIndex);
            persistReadingPosition({ activeBlockId: nextReadingTarget.blockId });
          });
        },
      }
    : t01ReactionPending
      ? {
        actionId: 'A4_T01_REVEAL_REACTION', kind: 'memory', target: 'T01_ORIGINAL',
        label: '读完笔记，看看两人的反应', state: 'ready',
        onActivate: () => {
          revealAct4ReaderEnding(readingSpaceKey, 'T01_ORIGINAL');
          setReaderProgressRevision((revision) => revision + 1);
        },
      }
    : reviewing
      ? {
        actionId: 'A4_RETURN_TO_CURRENT_PROGRESS', kind: 'return', label: '返回当前阅读进度', state: 'ready',
        onActivate: returnToCurrent,
      }
      : {
      actionId: `A4_${stage}_CONTINUE_READING`,
      kind: stage === 'T10' ? 'story' : 'memory',
      target: stage === 'T10' ? 'A4_COMPLETE' : `A4_READ_T${String(Number(stage.slice(1)) + 1).padStart(2, '0')}`,
      label: finalCompleted ? '第四幕已完成' : stage === 'T10' ? '完成第四幕' : '读完这一段，继续',
      state: finalCompleted ? 'completed' : actionCompleted ? 'ready' : 'blocked',
      reason: actionCompleted ? undefined : blockedReason[stage] ?? '先读完这一段，再继续。',
      onActivate: () => continueCurrentSection(stage),
    };

  const t05PartialRecapAvailable = stage === 'T05' && Boolean(primaryPage && primaryPage.from >= 8)
    && activeReadingTarget?.blockId === primaryBlock?.id
    && Boolean(activeReadingTarget && (!activeReadingTarget.coverRequired || activeReadingTarget.coverOpen));
  const { visibleExplanationIds } = deriveReaderVisibility({
    visibleBlocks,
    pageTargets,
    sectionExplanationId: section.explanationId,
    partialRecapAvailable: t05PartialRecapAvailable && !moreBeats,
    explanationRevealAllowed: !section.explanationRevealAfterActionId || hasAction(section.explanationRevealAfterActionId),
  });
  const completedSectionIds = state.completedNarrativeSectionIds;
  const availableSections = act4NarrativeSections.filter((item) => completedSectionIds.includes(item.id) || item.stage === currentStage);
  const textBySection = new Map(act4NarrativeSections.map((item) => [item.id, item.id === section.id ? displayTitle : item.title]));

  const readable = !privateBlogView && stage !== 'T03' && !zoomOpen && !advanceInBroadcast
    && (!activeReadingTarget?.coverRequired || activeReadingTarget.coverOpen);
  const { playing, togglePlay, pause } = useCinemaTransport(readerRef, {
    identity: beatKey + '/' + beat,
    enabled: readable,
    automatic: readable && !reviewing && continueAction.actionId.includes('_NEXT_PAGE_'),
    characters: beats[beat]?.map((line) => line.text).join('').length ?? activeBlock?.paragraphs.slice(activeReadingTarget?.page.from, activeReadingTarget?.page.to).join('').length ?? 0,
  });

  const renderInteractionAfter = (blockId: string): ReactNode => {
    if (reviewing) return null;
    if (stage === 'T02' && blockId === 'T02_ORIGINAL') {
      return <DeskLogin checked={state.checkedMailRecipients} onCheck={(recipient) => manager.checkAct4OldMail(recipient)}
        onLogin={(value) => manager.loginAct4Accounts(value)} loginSucceeded={hasAction('A4_T02_LOGIN_SUCCEEDED')} />;
    }
    if (stage === 'T04' && blockId === 'T04_CONTEXT' && !hasAction('A4_T04_WAKE_MAIL_OPENED')) {
      return <DeskInbox onOpen={() => performRevealAction('A4_T04_WAKE_MAIL_OPENED', 'T04_ORIGINAL', () => manager.viewAct4WakeMail())} />;
    }
    if (stage === 'T08' && blockId === 'T08_RETURN' && !hasAction('A4_T08_ARCHIVE_OPENED')) {
      return <section className="a4-reader__interaction" aria-label="打开档案" key="T08_ARCHIVE_INTERACTION">
        <p>他停在档案架前。可以选一份档案继续查看。</p>
        <button type="button" onClick={() => performRevealAction('A4_T08_ARCHIVE_OPENED', 'T08_ARCHIVE', () => { manager.openAct4Archive(); })}>查看 2008 年档案</button>
      </section>;
    }
    if (stage === 'T09' && blockId === 'T09_REPLY_AND_LAST_PAGE' && !hasAction('A4_T09_NOTE_HIDDEN')) {
      return <EscapeWalk mode="note" onComplete={() => performRevealAction('A4_T09_NOTE_HIDDEN', 'T09_NOTE_HIDDEN', () => { manager.hideAct4NarrativeNote(); })} />;
    }
    if (stage === 'T09' && blockId === 'T09_WALK_TO_DOOR' && !hasAction('A4_T09_DOOR_EXITED')) {
      return <EscapeWalk mode="door" onComplete={() => performRevealAction('A4_T09_DOOR_EXITED', 'T09_BROADCAST', () => { manager.exitAct4NarrativeDoor(); })} />;
    }
    if (stage === 'T10' && blockId === 'T10_AFTERMATH' && !hasAction('A4_T10_FINAL_MAIL_OPENED')) {
      return <DeskInbox final onOpen={() => transitionAct4View(() => {
          manager.openAct4FinalMail();
          // The mail becomes visible only after the action, so the current bounds do not include it yet.
          markAct4ReaderPageDisplayed(readingSpaceKey, 'T10_FINAL_MAIL', 0);
          setAct4ReadingPosition(readingSpaceKey, {
            ...readingPosition,
            activeBlockId: 'T10_FINAL_MAIL',
            pageIndexByBlock: { ...pageIndexByBlock, T10_FINAL_MAIL: 0 },
          });
        })} />;
    }
    return null;
  };

  const handleZoomKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setZoomOpen(false);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (first && last && event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (first && last && !event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const renderExplanationPanels = (ids: Iterable<string>) => <Act4ReaderReviewPanels
    ids={ids}
    stage={stage}
    recapSentenceLimit={t05RecapSentenceLimit}
    completedSectionIds={completedSectionIds}
    textBySection={textBySection}
    onReview={openReview}
  />;

  const renderVisibleSegments = (blockId: string, paragraphs: string[], currentPage: Act4TextSegment | undefined, visibleSegments: Act4TextSegment[], pageIndex: number, pageCount: number, focusCurrentPage = true) => <Act4ReaderStoryBody
    stage={stage}
    blockId={blockId}
    beatLines={focusCurrentPage && currentPage ? beats[beat] : undefined}
    beatIndex={focusCurrentPage ? beat : 0}
    beatCount={focusCurrentPage ? beats.length : 0}
    paragraphs={paragraphs}
    currentPage={currentPage}
    visibleSegments={visibleSegments}
    pageIndex={pageIndex}
    pageCount={pageCount}
    headingTitle={displayTitle}
    focusCurrentPage={focusCurrentPage}
    onAdvanceBroadcast={advanceInBroadcast && focusCurrentPage && actionCompleted ? () => continueCurrentSection('T09') : undefined}
  />;

  const renderEndingRecap = () => <>
    {renderExplanationPanels(visibleExplanationIds)}
    <section className="a4-reader__ending" aria-label="第四幕完结回顾">
      <h3>第四幕阅读完成</h3>
      <p>这段故事留下了已知的经历，也留下没有答案的部分。</p>
      <h4>时间线</h4>
      <ol>
        {act4NarrativeEnding.timeline.map((item) => <li key={item.when}><strong>{item.when}：</strong>{item.text}</li>)}
      </ol>
      <h4>人物和线索</h4>
      {act4NarrativeEnding.people.map((person) => <p key={person.name}><strong>{person.name}：</strong>{person.text}</p>)}
    </section>
  </>;

  const zoomIllustrationSource = zoomedIllustration?.assetId ? assetLoader.get(zoomedIllustration.assetId)?.src : undefined;

  return <InvestigationShell
    ariaLabel="第四幕故事阅读"
    actLabel="第四幕 · 暗潮"
    locationLabel={displayTitle}
    className={`investigation-shell--reading a4-reading-shell a4-cinema-shell${privateBlogView ? ' investigation-shell--reading-blog' : ''}`}
    objective={stage === 'T03'
      ? privateBlogOpen ? '浏览王澳按日期留下的私人动态；读到末尾后可以继续。' : '查看登录后的王澳私人动态。'
      : stage === 'T10' ? '读完结尾与最后一封邮件，保留仍未确定的去向。'
        : activeReadingTarget ? '继续读完当前内容；需要行动时，会在这里出现。' : '这一部分已经读完，可以继续。'}
    helpText={stage === 'T03' ? '可以按日期回看，也可以收藏想留意的一条。' : '阅读故事文字；需要时可以放大配图。已读内容可以回看，需要做的事由你决定。'}
    actions={privateBlogView || advanceInBroadcast || continueAction.actionId === 'A4_RETURN_TO_CURRENT_PROGRESS' ? [] : [continueAction]}
    operationTools={stage !== 'T03' && activeReadingTarget && (activeReadingTarget.pages.length > 1 || beats.length > 1)
      && (!activeReadingTarget.coverRequired || activeReadingTarget.coverOpen) ? <><Act4ReaderPager
        key={activeReadingTarget.blockId}
        blockId={activeReadingTarget.blockId}
        pages={activeReadingTarget.pages}
        pageIndex={activeReadingTarget.pageIndex}
        highWaterPageIndex={displayedPageIndexForTarget(activeReadingTarget)}
        beatIndex={beat}
        beatCount={beats.length}
        onSelectPage={(index) => {
          pause();
          if (beat > 0 && index === -1) changeBeat(beat - 1);
          else selectReadingPage(activeReadingTarget, index);
        }}
      />
      {continueAction.state === 'blocked' && <button type="button" className="a4-cinema-jump" onClick={() => {
        const target = readerRef.current?.querySelector<HTMLElement>('.a4-reader__interaction');
        target?.scrollIntoView?.({ block: 'center' });
        target?.querySelector<HTMLElement>('button:not(:disabled), input:not(:disabled)')?.focus({ preventScroll: true });
      }}>前往操作 ↓</button>}
      {!reviewing && (playing || continueAction.actionId.includes('_NEXT_PAGE_')) && <button type="button" className="a4-cinema-play" aria-pressed={playing} onClick={togglePlay}>{playing ? '暂停' : '自动'}</button>}</> : undefined}
    exitLabel="返回桌面"
    onExit={onExit}
  >
    <div className={`a4-reader a4-cinema a4-reader--${presentationKind}${privateBlogView ? ' a4-reader--private-blog-open' : ''}`} style={{ '--a4-reader-font-size': `${uiPreferences.readerFontSize}px` } as CSSProperties} data-stage={stage} data-film={isFilm} data-act4-stage={currentStage} data-reading-stage={stage} data-presentation-kind={presentationKind} ref={readerRef} tabIndex={-1}>
      <aside className="a4-reader__desk-tools" aria-label="阅读目录与进度">
        <header className="a4-reader__heading">
          <h2 className="sr-only">{displayTitle}</h2>
          <p className="a4-reader__perspective" data-perspective={section.perspective}>
            {displayPeriodLabel}{isWangaoMemory && !displayPeriodLabel.includes('王澳') ? ' · 王澳' : ''} · {isWangaoMemory ? '王澳当时的回忆' : perspectiveLabel(section.perspective)}{reviewing ? ' · 回看' : ''}
          </p>
          {reviewing && !privateBlogView && <button type="button" className="a4-reader__return-current" onClick={returnToCurrent}>回到当前阅读</button>}
        </header>

        <details className="a4-reader__index">
          <summary>章节目录</summary>
          <nav aria-label="已读章节目录"><small>点击正文、空格或方向键翻页。自动阅读会在需要操作时暂停。</small>
            {availableSections.map((item) => <button type="button" key={item.id} data-review-trigger={`index-${item.stage}`} aria-current={stage === item.stage ? 'page' : undefined} onClick={(event) => {
                const details = event.currentTarget.closest('details');
                if (details) details.open = false;
                openReview(item.stage, `index-${item.stage}`);
              }}>
              {item.stage === currentStage ? '当前：' : ''}{item.stage === stage ? displayTitle : item.title}
            </button>)}
          </nav>
        </details>
      </aside>
      <article className="a4-reader__story" aria-label={`${displayTitle}故事`}>
        <div className="a4-reader__blocks">
          {visibleBlocks.map((block, blockOrder) => {
            if (blockOrder > activeReadingBlockIndex) return null;
            const segments = pagesForBlock(block);
            const pages = segments.filter((item) => item.role === 'page' || item.role === 'whole');
            const pageIndex = storedPageIndex(block, pages);
            const frame = (children: ReactNode) => {
              const props = { stage, blockId: block.id, pageIndex, pageCount: pages.length };
              return stage === 'T09' ? <Act4Escape key={block.id} {...props}>{children}</Act4Escape>
                : ['T01', 'T02', 'T03', 'T04', 'T10'].includes(stage)
                  ? <Act4Desk key={block.id} {...props}>{children}</Act4Desk> : children;
            };
            if (stage === 'T03' && block.id === 'T03_ORIGINAL') {
              const blogPosts = act4PrivateBlogPosts(block.paragraphs);
              return frame(<div className="a4-reader__block-stack" key={block.id}>
                <section
                  className="a4-reader__block a4-reader__block--novel-excerpt a4-reader__block--private-blog"
                  data-block-id={block.id}
                  data-source-ref-id={block.sourceRefId}
                  data-content-kind={block.kind}
                  data-presentation-kind={presentationKind}
                  data-paragraph-count={block.paragraphs.length}
                  data-reading-view={privateBlogOpen ? 'blog' : 'context'}
                >
                  {privateBlogOpen
                    ? <Act4PrivateBlog
                      openingText={block.paragraphs[0]}
                      posts={blogPosts}
                      closingText={block.paragraphs.at(-1) ?? ''}
                      bookmarkedDates={bookmarkedBlogDates}
                      onToggleBookmark={toggleBookmark}
                      onReturnToContext={() => togglePrivateBlog(false)}
                      onContinue={() => reviewing ? returnToCurrent() : continueCurrentSection('T03')}
                      continueLabel={reviewing ? '返回当前阅读进度' : '读完动态，继续'}
                    />
                    : <div className="a4-private-blog-gateway" tabIndex={-1} aria-label="动态记录入口">
                      <p className="a4-private-blog-gateway__source">{block.paragraphs[0]}</p>
                      <div className="a4-private-blog-gateway__card">
                        <p>私人动态 · 账号记录</p>
                        <h3>王澳的动态</h3>
                        <p>2020 年 4 月 3 日至 19 日 · {blogPosts.length} 条按日期记录</p>
                      </div>
                    </div>}
                </section>
              </div>);
            }
            if (blockOrder < activeReadingBlockIndex) {
              const previousPage = pages[pages.length - 1];
              const previousProgress = act4ReaderBlockProgress(readerProgress, readingSpaceKey, block.id);
              const previousEndingVisible = stage === 'T01' && block.id === 'T01_ORIGINAL'
                ? previousProgress.endingRevealed
                : stage === 'T02' && block.id === 'T02_ORIGINAL'
                  ? hasAction('A4_T02_LOGIN_SUCCEEDED')
                  : true;
              const previousSegments = [...pages, ...(previousEndingVisible ? segments.filter((item) => item.role === 'ending') : [])];
              return <details className="a4-reader__past-block" key={block.id}>
                <summary>{block.kind === 'adaptation-bridge' ? '关于王澳的回忆' : `回看已读内容：${previousPage?.sceneLabel || previousPage?.label || section.title}`}</summary>
                {renderVisibleSegments(block.id, block.paragraphs, previousPage, previousSegments, Math.max(0, pages.length - 1), pages.length, false)}
              </details>;
            }
            const currentPage = pages[pageIndex];
            const currentKey = `${stage}:${reviewing ? 'review' : 'current'}:${block.id}`;
            const coverKey = stage === 'T01' || stage === 'T10'
              ? `${currentKey}:cover`
              : `${currentKey}:${currentPage?.sceneId ?? block.id}:cover`;
            const coverRequired = needsCover(block, pageIndex);
            const coverOpen = openedCoverKeys.has(coverKey);
            const showCover = coverRequired && !coverOpen;
            const blockPagePresentation = act4PagePresentation(stage, pageIndex, block.id, currentPage?.label, currentPage?.sceneIndex);
            const coverTitle = stage === 'T01'
              ? '小 A 的笔记'
              : stage === 'T10' && block.id === 'T10_FINAL_MAIL'
                ? '最后一封邮件'
                : blockPagePresentation?.title ?? currentPage?.sceneLabel ?? currentPage?.label ?? section.title;
            const scenePage = Boolean(currentPage?.sceneId);
            const isBroadcast = block.id === 'T09_BROADCAST';
            const isFinalMail = block.id === 'T10_FINAL_MAIL';
            const isNotebook = block.id === 'T01_ORIGINAL';
            const notebookLastPage = isNotebook && pageIndex === pages.length - 1;
            const aftermath = block.id === 'T10_AFTERMATH' ? ({
              T10_SEARCH: ['IMG_A4_T10_001', '查找公开资料'],
              T10_WORDS: ['IMG_A4_T10_002', '重新核对两张纸片'],
              T10_KITCHEN_MEMORY: ['IMG_A4_T08_010', '地下厨房的记忆'],
              T10_DAILY_LIFE: ['IMG_A4_T10_003', '桌边放着三杯饮料'],
              T10_MESSAGES: ['IMG_A4_T10_004', '后来往来的消息'],
            } as Record<string, string[]>)[currentPage?.sceneId ?? currentPage?.id] : undefined;
            const coverAssetId = aftermath ? aftermath[0] : isBroadcast || isFinalMail || (isNotebook && pageIndex > 0 && !notebookLastPage)
              ? undefined
              : notebookLastPage ? 'IMG_A4_T09_003'
              : scenePage ? blockPagePresentation?.illustrationAssetId
              : blockPagePresentation?.illustrationAssetId ?? ((block.id === primaryBlock?.id || stage === 'T10') ? section.illustrationAssetId : undefined);
            const coverAlt = aftermath ? aftermath[1] : notebookLastPage ? '褐色笔记本的末页与覆在旁边的透明胶'
              : blockPagePresentation?.illustrationAlt
                ?? (scenePage ? coverTitle : ((block.id === primaryBlock?.id || stage === 'T10') ? section.illustrationAlt : undefined))
                ?? `${section.title}场景`;
            const coverSource = coverAssetId ? assetLoader.get(coverAssetId)?.src : undefined;
            const coverAvailable = Boolean(coverSource) && failedIllustrationAssetId !== coverAssetId;
            const coverPeriod = blockPagePresentation?.periodLabel ?? section.periodLabel;
            const visibleSegments = [
              currentPage,
              ...(pageIndex === pages.length - 1 && (
                stage === 'T01' && block.id === 'T01_ORIGINAL'
                  ? act4ReaderBlockProgress(readerProgress, readingSpaceKey, block.id).endingRevealed || t01ReactionAvailableForReview
                  : stage === 'T02' && block.id === 'T02_ORIGINAL'
                    ? hasAction('A4_T02_LOGIN_SUCCEEDED')
                    : true
              ) ? segments.filter((item) => item.role === 'ending') : []),
            ].filter((item): item is NonNullable<typeof item> => Boolean(item));
            const isMailBlock = ['T02_ORIGINAL', 'T04_ORIGINAL', 'T08_RETURN', 'T09_REPLY_AND_LAST_PAGE', 'T10_FINAL_MAIL'].includes(block.id);
            const mayContinueBlock = !moreBeats && pageIndex === pages.length - 1 && (!coverRequired || coverOpen);
            const leadSegments = segments.filter((item) => item.role === 'lead');
            return frame(<div className="a4-reader__block-stack" key={block.id}>
              <section
                className={`a4-reader__block a4-reader__block--${block.kind}${stage === 'T03' ? ' a4-reader__block--timeline' : ''}${isMailBlock ? ' a4-reader__block--email' : ''}${coverAssetId && !showCover ? ' a4-reader__block--with-inline-art' : ''}`}
                data-block-id={block.id}
                data-source-ref-id={block.sourceRefId}
                data-content-kind={block.kind}
                data-presentation-kind={presentationKind}
                data-paragraph-count={block.paragraphs.length}
              >
                {stage === 'T01' && block.id === 'T01_ORIGINAL' && leadSegments.length > 0 && <details className="a4-reader__background-note" key={showCover ? "opening" : "background"} open={showCover}>
                  <summary>回到酒店 · 故事开端</summary>
                  {renderVisibleSegments(block.id, block.paragraphs, undefined, leadSegments, 0, pages.length)}
                </details>}
                {stage !== 'T01' && leadSegments.length > 0 && renderVisibleSegments(block.id, block.paragraphs, undefined, leadSegments, 0, pages.length)}
                {showCover ? <Act4ReaderCover
                  blockId={block.id}
                  assetId={coverAssetId}
                  source={coverAvailable ? coverSource : undefined}
                  alt={coverAlt}
                  period={coverPeriod}
                  title={coverTitle}
                  wangaoMemory={isWangaoMemory}
                  zoomButtonRef={zoomButtonRef}
                  onImageError={() => { if (coverAssetId) setFailedIllustrationAssetId(coverAssetId); }}
                  onZoom={() => { setZoomedIllustration({ assetId: act4IllustrationDetailAssetIdForSource(coverAssetId!) ?? coverAssetId!, alt: coverAlt }); setZoomOpen(true); }}
                /> : <>
                {block.kind === 'adaptation-bridge'
                  ? <details className="a4-reader__bridge">
                    <summary>王澳当时记得的事</summary>
                    {renderVisibleSegments(block.id, block.paragraphs, currentPage, visibleSegments, pageIndex, pages.length)}
                  </details>
                  : <>
                    {coverAssetId && !showCover && <figure className="a4-reader__inline-art" data-illustration-id={coverAssetId}>
                      {coverAvailable
                        ? <div className="a4-reader__inline-art-frame">
                          <img key={coverAssetId} src={coverSource} alt={coverAlt} onError={() => setFailedIllustrationAssetId(coverAssetId)} />
                          <button ref={zoomButtonRef} type="button" className="a4-reader__zoom-mag" aria-label="放大配图" onClick={() => {
                            setZoomedIllustration({ assetId: act4IllustrationDetailAssetIdForSource(coverAssetId) ?? coverAssetId, alt: coverAlt });
                            setZoomOpen(true);
                          }}>
                            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                              <circle cx="6.5" cy="6.5" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
                              <path d="M9.6 9.6 13.2 13.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                            </svg>
                          </button>
                        </div>
                        : <figcaption>{coverAlt}（配图暂不可用）</figcaption>}
                    </figure>}
                    {renderVisibleSegments(block.id, block.paragraphs, currentPage, visibleSegments, pageIndex, pages.length)}
                  </>}
                </>}
              </section>
              {mayContinueBlock && renderInteractionAfter(block.id)}
            </div>);
          })}
        </div>

        {!moreBeats && stage !== 'T10' && visibleExplanationIds.size > 0 && <div className="a4-reader__explanations" aria-label="故事回顾">
          {renderExplanationPanels(visibleExplanationIds)}
        </div>}

        {!reviewing && finalCompleted && <details className="a4-reader__final-recap" onToggle={(event) => setEndingRecapExpanded(event.currentTarget.open)}>
          <summary>展开人物、时间线与解释回顾</summary>
          {endingRecapExpanded && <div className="a4-reader__final-recap-content">{renderEndingRecap()}</div>}
        </details>}
      </article>

      {zoomOpen && zoomedIllustration && <Act4ReaderIllustrationDialog
        source={zoomIllustrationSource}
        alt={zoomedIllustration.alt}
        fallback={`${zoomedIllustration.alt}的独立放大近景暂不可用。`}
        dialogRef={dialogRef}
        onKeyDown={handleZoomKeyDown}
        onClose={() => setZoomOpen(false)}
      />}
    </div>
  </InvestigationShell>;
}

export const Act4NarrativeReader = memo(Act4NarrativeReaderView);
