import { mountSiteSound } from '../../media/siteSound';
import { walkRoom } from "../../core/domain/act3";
import { locationFor } from './walk/itinerary';
import { WalkScene } from "./walk/WalkScene";
import { useEffect, useRef, useState, type ComponentProps, type ComponentType } from 'react';
import { assetLoader } from '../../core/assetLoader';
import { StateManager, stateManager as defaultManager } from '../../core/stateManager';
import { useAppSelector } from '../../core/hooks/useAppSelector';
import { equalAct3Snapshot, selectAct3Snapshot } from '../../core/store/selectors';
import type { Act3ActiveStage, Act3Hotspot, Act3Lens } from '../../core/types';
import '../../act3/act3Scene.css';
import { PhotoViewport, type PhotoMarker } from '../../components/PhotoViewport';
import { InvestigationDetail } from '../../components/investigation/InvestigationDetail';
import { InvestigationShell } from '../../components/investigation/InvestigationShell';
import type { InvestigationAction, InvestigationMaterialLink } from '../../components/investigation/types';
import { act3PhotoLayout } from '../../data/act3PhotoLayout';
import { act3FirstLensId, act3LensById, act3RequiredClueIds, act3StageDoc, ACT3_STAGE_NEXT } from '../../data/act3Data';
import { act3LensDescriptionFor, act3LensTitleFor, act3MovementClassForStage, act3MovementForStage, act3ObjectiveFor, act3PlaceForLens, act3RouteLabelFor, act3StageCompletionLabel } from '../../data/act3Presentation';
import { findAct3RoutePathToClue, getAct3RouteAvailability } from '../../story/investigation/act3RoutePolicy';
import { act3HotspotActionLabel } from '../../story/investigation/actionPresentation';
import { act3HotspotPrompt } from './act3HotspotPrompt';
import { FilmSubtitle } from '../../design/photoInteractions/FilmSubtitle';
import { centerPhotoMarkerOnWideCanvas, fullScenePhoto, mapHotspotsToFullScene, shouldFadeWidePhotoEdges, shouldUseWideScenePhoto, wideScenePhoto } from '../../design/photoInteractions/wideScenePhoto';
import { useWideInvestigation } from '../../components/investigation/useWideInvestigation';
import { ClueDetailEvidence } from './FieldEvidence';
import { FieldNotes } from './FieldNotes';
import { FieldTrail } from './FieldTrail';
import '../../act3/fieldCinema.css';
import '../../act3/fieldEvidence.css';
import { WidePhotoOriginal } from '../../design/photoInteractions/WidePhotoOriginal';

type Act3PhotoViewportProps = ComponentProps<typeof PhotoViewport> & { explorationMode?: boolean; revealBeat?: boolean };
const Act3PhotoViewport = PhotoViewport as ComponentType<Act3PhotoViewportProps>;

export interface Act3InvestigationProps {
  manager?: StateManager;
  onReturnToDesktop?: () => void;
  onOpenAct4?: () => void;
}

const STAGE_TITLE: Record<Act3ActiveStage, string> = {
  T00: '再次进山',
  T01: '启明旧址入口',
  T02: '教室与标语',
  T03: '禁闭区',
  T04: '档案室',
  T05: '广播室',
  T06: '厨房与空神龛',
  T07: '一层返程',
};

const STANCE_LABEL: Record<Act3Lens['stance'], string> = {
  look: '远处观察',
  approach: '靠近查看',
  crouch: '低处观察',
  enter: '进入室内',
};

function displayedLensTitle(stage: Act3ActiveStage, lens: Act3Lens, inspectedClueIds: readonly string[]): string {
  const title = act3LensTitleFor(lens.id, lens.title, inspectedClueIds);
  if (stage === 'T03' && lens.id === 'LENS_A3_T03_002' && !inspectedClueIds.includes('CLUE_A3_T03_24H')) return '门牌近处';
  if (stage === 'T03' && lens.id === 'LENS_A3_T03_004' && !inspectedClueIds.includes('CLUE_A3_T03_48_72H')) return '门牌近处';
  return title;
}

function displayedLensPlace(stage: Act3ActiveStage, lens: Act3Lens, inspectedClueIds: readonly string[]): string {
  const hasObserved24HourMarker = inspectedClueIds.includes('CLUE_A3_T03_24H');
  if (stage === 'T03' && ['LENS_A3_T03_002', 'LENS_A3_T03_003'].includes(lens.id) && !hasObserved24HourMarker) return '走廊房门';
  if (stage === 'T03' && lens.id === 'LENS_A3_T03_004' && !inspectedClueIds.includes('CLUE_A3_T03_48_72H')) return '走廊房门';
  return act3PlaceForLens(lens.id, lens.title);
}

function observationRoleForClue(clueId: string, requiredClueIds: ReadonlySet<string>, routeRequiredClueIds: ReadonlySet<string>): { value: string; label: string; isRequired: boolean; isRouteRequired: boolean } {
  const isRequired = requiredClueIds.has(clueId);
  const isRouteRequired = routeRequiredClueIds.has(clueId);
  const roles = [
    ...(isRequired ? ['required'] : []),
    ...(isRouteRequired ? ['route'] : []),
  ];
  if (!roles.length) roles.push('optional');
  const labels = roles.map((role) => role === 'required' ? '阶段必需' : role === 'route' ? '路线依据' : '可选观察');
  return { value: roles.join(' '), label: labels.join(' · '), isRequired, isRouteRequired };
}

export function Act3Investigation({ manager = defaultManager, onReturnToDesktop, onOpenAct4 }: Act3InvestigationProps) {
  const state = useAppSelector(manager, selectAct3Snapshot, equalAct3Snapshot);
  const stage = state.modules.act3.stage;
  useEffect(mountSiteSound, []);
  const wide = useWideInvestigation();
  const [photoMode, setPhotoMode] = useState(false);
  const lensRef = useRef<HTMLDivElement>(null);
  const [hotspotId, setHotspotId] = useState<string | null>(null);
  const [readNarrationLensIds, setReadNarrationLensIds] = useState<Set<string>>(() => new Set());
  const [hintAvailable, setHintAvailable] = useState(false);
  const [wideFailureAssetId, setWideFailureAssetId] = useState<string | null>(null);
  const [originalFailureAssetId, setOriginalFailureAssetId] = useState<string | null>(null);
  const [photoRetry, setPhotoRetry] = useState(0);
  useEffect(() => {
    setHintAvailable(false);
    if (stage === 'inactive') return;
    const lensId = state.modules.act3.currentLensId;
    if (!lensId) return;
    const timer = window.setTimeout(() => setHintAvailable(true), 20_000);
    return () => window.clearTimeout(timer);
  }, [stage, state.modules.act3.currentLensId]);

  useEffect(() => {
    if (stage === 'inactive') return;
    const currentId = state.modules.act3.currentLensId;
    if (!currentId || !act3LensById(stage, currentId)) manager.enterAct3Lens(act3FirstLensId(stage));
  }, [stage, state.modules.act3.currentLensId, manager]);

  if (stage === 'inactive') {
    return <InvestigationShell className="act3-investigation" ariaLabel="第三幕调查" actLabel="第三幕" locationLabel="启明遗址调查" objective="第三幕尚未开始。" onExit={onReturnToDesktop ?? (() => {})}>
      <p className="act3-investigation__empty">第三幕尚未开始。</p>
    </InvestigationShell>;
  }

  if (wide && !photoMode && !state.game.flags.FLAG_A3_SITE_EXITED) {
    const location = locationFor(state.modules.act3);
    const room = walkRoom(state.modules.act3);
    if (location || stage === 'T02' || stage === 'T07') {
      return <WalkScene key={stage + (location?.id ?? room)} stage={stage} room={room} location={location}
        manager={manager} found={state.modules.act3.inspectedClueIds} onExit={onReturnToDesktop}
        fallback={() => setPhotoMode(true)} />;
    }
  }
  const doc = act3StageDoc(stage);
  const currentLensId = state.modules.act3.currentLensId;
  const lens: Act3Lens | null = currentLensId ? act3LensById(stage, currentLensId) : null;
  if (!lens) return <InvestigationShell className={`act3-investigation investigation-shell--exploration act3-investigation--${act3MovementClassForStage(stage)}`} ariaLabel="第三幕调查" actLabel={`第三幕 · ${act3MovementForStage(stage)}`} locationLabel={STAGE_TITLE[stage]} objective={act3ObjectiveFor(stage, state.modules.act3.inspectedClueIds)} onExit={onReturnToDesktop ?? (() => {})}><p className="act3-investigation__empty">当前镜头暂时无法显示，可从已知地点返回。</p></InvestigationShell>;

  const assetSrc = assetLoader.get(lens.assetId)?.src;
  const fullSceneSrc = fullScenePhoto(lens.assetId);
  const useFullScene = Boolean(fullSceneSrc) && wideFailureAssetId !== lens.assetId && originalFailureAssetId !== lens.assetId;
  const wideSrc = wideScenePhoto(lens.assetId);
  const useWidePhoto = !useFullScene && shouldUseWideScenePhoto({ wideAvailable: Boolean(wideSrc), wideFailed: wideFailureAssetId === lens.assetId, originalFailed: originalFailureAssetId === lens.assetId });
  const photoSrc = useFullScene ? fullSceneSrc : useWidePhoto ? wideSrc : assetSrc;
  const displayedPhotoSrc = photoSrc && photoRetry > 0
    ? `${photoSrc}${photoSrc.includes('?') ? '&' : '?'}retry=${photoRetry}`
    : photoSrc;
  const lensHotspot = hotspotId ? lens.hotspots.find((item) => item.clueId === hotspotId) : undefined;
  const entranceStage = stage === 'T00' || stage === 'T01';
  const leftSite = stage === 'T07' && state.game.flags.FLAG_A3_SITE_EXITED === true;
  const exitView = leftSite && lens.id === 'LENS_A3_T07_008';
  const inspected = state.modules.act3.inspectedClueIds;
  const visitedLensIds = state.modules.act3.visitedLensIds;
  const lensTitle = displayedLensTitle(stage, lens, inspected);
  const lensPlace = displayedLensPlace(stage, lens, inspected);
  const lensDescription = act3LensDescriptionFor(lens.id, lens.description, inspected);
  const samePlaceLenses = doc.lenses.filter((item) => act3PlaceForLens(item.id, item.title) === act3PlaceForLens(lens.id, lens.title));
  const samePlaceLensIndex = samePlaceLenses.findIndex((item) => item.id === lens.id) + 1;
  const requiredClueIds = act3RequiredClueIds(stage);
  const requiredClueIdSet = new Set(requiredClueIds);
  const routeRequiredClueIdSet = new Set(doc.lenses.flatMap((item) => [
    ...(item.requiresClueIds ?? []),
    ...item.routes.flatMap((route) => route.requiresClueIds ?? []),
  ]));
  const missingRequiredIds = requiredClueIds.filter((id) => !inspected.includes(id));
  const completedRequiredCount = requiredClueIds.length - missingRequiredIds.length;
  const hotspotRole = (hotspot: Act3Hotspot) => observationRoleForClue(hotspot.clueId, requiredClueIdSet, routeRequiredClueIdSet);
  const pendingPhotoHotspots = lens.hotspots.filter((hotspot) => !inspected.includes(hotspot.clueId));
  const unobservedPhotoHotspotCount = pendingPhotoHotspots.length;
  const pendingPhotoRequiredCount = pendingPhotoHotspots.filter((hotspot) => hotspotRole(hotspot).isRequired).length;
  const pendingPhotoRouteOnlyCount = pendingPhotoHotspots.filter((hotspot) => {
    const role = hotspotRole(hotspot);
    return role.isRouteRequired && !role.isRequired;
  }).length;
  const pendingPhotoOptionalCount = pendingPhotoHotspots.filter((hotspot) => {
    const role = hotspotRole(hotspot);
    return !role.isRequired && !role.isRouteRequired;
  }).length;
  const nextStage = ACT3_STAGE_NEXT[stage];

  const hotspotByClue = new Map(doc.lenses.flatMap((item) => item.hotspots.map((hotspot) => [
    hotspot.clueId, { hotspot, lensId: item.id, lensTitle: item.title },
  ] as const)));
  const currentMissingRequiredHotspot = lens.hotspots.find((hotspot) => missingRequiredIds.includes(hotspot.clueId));
  const nextMissingRequired = missingRequiredIds.map((id) => hotspotByClue.get(id)?.hotspot).find((hotspot) => hotspot !== undefined);
  const missingXiaoyueMemory = [currentMissingRequiredHotspot, nextMissingRequired]
    .some((hotspot) => hotspot?.clueId === 'CLUE_A3_T07_XIAOYUE_MEMORY');
  const currentPhotoNeedsObservationHint = (() => {
    if (pendingPhotoRequiredCount > 0) {
      const routeNote = pendingPhotoRouteOnlyCount > 0 ? `另有${pendingPhotoRouteOnlyCount}处路线依据待查看。` : '';
      const optionalNote = pendingPhotoOptionalCount > 0 ? `另外${pendingPhotoOptionalCount}处是可选观察。` : '';
      return `当前照片还有${pendingPhotoRequiredCount}处阶段必需观察未完成，请主动查看对应热点。${routeNote}${optionalNote}`;
    }
    if (pendingPhotoRouteOnlyCount > 0) {
      const optionalNote = pendingPhotoOptionalCount > 0 ? `另有${pendingPhotoOptionalCount}处可选观察。` : '';
      return `当前照片还有${pendingPhotoRouteOnlyCount}处路线依据待查看；查看后可进入关联镜头。${optionalNote}`;
    }
    return `当前照片还有${pendingPhotoOptionalCount}处可选观察；可按需要查看，也可沿现有地点路线继续。`;
  })();
  const missingRequiredHint = missingRequiredIds.length === 0
    ? '本阶段必需观察已齐。'
    : missingXiaoyueMemory
      ? `本阶段还缺${missingRequiredIds.length}处必需观察，请沿现有路线去听小月说完这一段。`
      : `本阶段还缺${missingRequiredIds.length}处必需观察，请沿现有地点路线继续寻找。`;
  const blockedForwardHint = unobservedPhotoHotspotCount > 0
    ? `${currentPhotoNeedsObservationHint} ${missingRequiredHint}`
    : missingRequiredIds.length === 0
      ? '本阶段必需观察已齐，当前照片上的热点也都已观察。'
      : missingXiaoyueMemory
        ? `本阶段还缺${missingRequiredIds.length}处必需观察。先听小月说完这一段，再继续。`
        : `本阶段还缺${missingRequiredIds.length}处必需观察；当前照片热点已全部观察，请沿现有地点路线前往其他照片。`;
  const photoObservationNote = unobservedPhotoHotspotCount > 0
    ? `${currentPhotoNeedsObservationHint} ${missingRequiredHint}`
    : missingRequiredIds.length === 0
      ? '本阶段必需观察已齐，当前照片上的热点也都已查看。'
      : missingXiaoyueMemory
        ? `当前照片热点已全部观察；本阶段还缺${missingRequiredIds.length}处必需观察，先听小月说完这一段。`
        : `当前照片热点已全部观察；本阶段还缺${missingRequiredIds.length}处必需观察，请沿现有地点路线继续寻找。`;
  const safePathToMissingRequiredClue = (clueId: string, currentLens = lens.id, alreadyInspected = inspected): string[] | null => {
    const path = findAct3RoutePathToClue(stage, currentLens, clueId, alreadyInspected);
    const target = hotspotByClue.get(clueId);
    if (path === null || !target) return null;
    const inspectedAfterOpening = [...new Set([...alreadyInspected, clueId])];
    const otherMissing = act3RequiredClueIds(stage).filter((requiredId) =>
      requiredId !== clueId && !inspectedAfterOpening.includes(requiredId));
    const reachableBeforeOpening = otherMissing.filter((requiredId) =>
      findAct3RoutePathToClue(stage, currentLens, requiredId, alreadyInspected) !== null);
    if (reachableBeforeOpening.some((requiredId) =>
      findAct3RoutePathToClue(stage, target.lensId, requiredId, inspectedAfterOpening) === null)) return null;
    return path;
  };
  const hotspotLabel = (hotspot: Act3Hotspot) => act3HotspotPrompt(stage, hotspot.clueId, hotspot.label, inspected);
  const canReopenApproachPhoto = (path: readonly string[], visited: readonly string[]) =>
    entranceStage && path.length > 0 && path.every((id) => visited.includes(id));
  const findMaterialLinks = (clueIds: string[]): InvestigationMaterialLink[] => clueIds.flatMap((clueId) => {
    const entry = hotspotByClue.get(clueId);
    if (!entry) return [];
    const path = safePathToMissingRequiredClue(clueId);
    // Route explanations must not name evidence on a photograph the player
    // has not reached. The ordinary forward action is still available.
    if (path === null || (wide && path.length > 0 && !visitedLensIds.includes(entry.lensId))) return [];
    const label = hotspotLabel(entry.hotspot);
    return [{ id: clueId, label: canReopenApproachPhoto(path, visitedLensIds) ? `${entry.lensTitle} · ${label}` : label }];
  });

  const openHotspot = (clueId: string) => {
    manager.inspectAct3Clue(clueId);
    setHotspotId(clueId);
  };

  const openRelatedMaterial = (clueId: string) => {
    const liveAct3 = manager.getState().modules.act3;
    if (liveAct3.stage !== stage) return;
    const path = safePathToMissingRequiredClue(
      clueId,
      liveAct3.currentLensId ?? lens.id,
      liveAct3.inspectedClueIds,
    );
    if (path === null) return;
    if (path.length === 0) {
      openHotspot(clueId);
      return;
    }
    const reviewPath = canReopenApproachPhoto(path, liveAct3.visitedLensIds) ? path : path.slice(0, 1);
    for (const targetLensId of reviewPath) {
      if (!manager.enterAct3Lens(targetLensId)) break;
      setHotspotId(null);
    }
  };

  const rawPhotoHotspots: PhotoMarker[] = lens.hotspots.map((hotspot) => ({
    id: hotspot.clueId,
    label: hotspotLabel(hotspot),
    ...act3PhotoLayout[lens.id]?.[hotspot.clueId],
    x: act3PhotoLayout[lens.id]?.[hotspot.clueId]?.x ?? .5,
    y: act3PhotoLayout[lens.id]?.[hotspot.clueId]?.y ?? .5,
    presentation: 'focus-box',
    active: inspected.includes(hotspot.clueId),
    guided: entranceStage && requiredClueIdSet.has(hotspot.clueId),
    onActivate: () => openHotspot(hotspot.clueId),
  }));
  const photoHotspots = useFullScene
    ? mapHotspotsToFullScene(lens.assetId, rawPhotoHotspots)
    : useWidePhoto ? rawPhotoHotspots.map(centerPhotoMarkerOnWideCanvas) : rawPhotoHotspots;
  // Keep high signs and low objects in frame on ultrawide displays. The frame
  // is resized as one unit, so the photograph and hit regions stay registered.
  const edgePhoto = wide && photoHotspots.some(item => item.y < .32 || item.y >= .65);
  const framing = wide && photoHotspots.some(item => item.y > .75) ? 'floor'
    : wide && photoHotspots.some(item => item.y >= .65) ? 'low' : undefined;
  const fit = !edgePhoto && (useWidePhoto || useFullScene) ? 'adaptive' : 'contain';
  const act3StoryMarkOverlay = useFullScene && lens.id === 'LENS_A3_T04_001'
    ? <div className="wide-photo-original act3-story-mark-overlay" aria-hidden="true">
      <span className="wide-photo-original__mark wide-photo-original__mark--plaque" style={{ left: '89.5%', top: '21%' }}>档案室</span>
      <span className="wide-photo-original__mark wide-photo-original__mark--plaque" style={{ left: '89.5%', top: '34%' }}>值班表</span>
    </div>
    : undefined;

  const actions: InvestigationAction[] = lens.routes.flatMap((route) => {
    const target = act3LensById(stage, route.target);
    if (!target) return [];
    const availability = getAct3RouteAvailability(stage, lens.id, route.target, inspected);
    const routeLabel = entranceStage && route.kind === 'return' ? route.label : act3RouteLabelFor(route.kind);
    // A few classroom links are one way. Once used, there is no route back to
    // the required observation and the stage can never be confirmed.
    const stranded = wide && availability.state === 'ready' && route.kind === 'move'
      && currentMissingRequiredHotspot
      && findAct3RoutePathToClue(stage, route.target, currentMissingRequiredHotspot.clueId, inspected) === null
      ? currentMissingRequiredHotspot : undefined;
    const routeReason = stage === 'T07' && route.target === 'LENS_A3_T07_007' && !inspected.includes('CLUE_A3_T07_NOTEBOOK_PICKUP')
      ? '还没有先完成当前取物动作。'
      : availability.reason;
    return [{
      actionId: route.actionId,
      kind: route.kind,
      target: route.target,
      label: routeLabel,
      state: stranded ? 'blocked' : availability.state,
      reason: stranded ? `离开后不能原路返回。请先在这里「${hotspotLabel(stranded)}」。` : routeReason,
      relatedMaterials: findMaterialLinks(stranded ? [stranded.clueId] : availability.relatedClueIds),
      onActivate: () => { if (!stranded && manager.enterAct3Lens(route.target)) setHotspotId(null); },
    }];
  });

  const currentObservation = currentMissingRequiredHotspot
    ?? (wide ? pendingPhotoHotspots.find(item => hotspotRole(item).isRouteRequired) : undefined);
  if ((entranceStage || wide) && currentObservation) {
    const clue = currentObservation;
    actions.push({
      actionId: `A3_OBSERVE_${clue.clueId}`, kind: 'observe', state: 'ready',
      label: clue.clueId === 'CLUE_A3_T06_TEMPLE_COMPARE' ? '核对两处底座' : hotspotLabel(clue), onActivate: () => openHotspot(clue.clueId),
    });
  } else if (entranceStage && !actions.some((action) => action.kind === 'move' && action.state === 'ready')) {
    const firstRecoverable = missingRequiredIds.find((clueId) => {
      const path = safePathToMissingRequiredClue(clueId);
      return path && canReopenApproachPhoto(path, visitedLensIds);
    });
    const location = firstRecoverable && hotspotByClue.get(firstRecoverable);
    if (firstRecoverable && location) actions.push({
      actionId: `A3_REVISIT_${firstRecoverable}`, kind: 'observe', state: 'ready',
      label: `回查${location.lensTitle}`, onActivate: () => openRelatedMaterial(firstRecoverable),
    });
  }

  if (stage === 'T07') {
    if (leftSite) {
      actions.push({
        actionId: 'A3_T07_OPEN_NOTEBOOK', kind: 'memory', target: 'A4_T01', label: '翻开笔记，继续调查',
        state: onOpenAct4 ? 'ready' : 'blocked',
        reason: onOpenAct4 ? undefined : '笔记阅读入口暂不可用。',
        onActivate: () => onOpenAct4?.(),
      });
    } else {
      const exitPath = findAct3RoutePathToClue(stage, lens.id, 'CLUE_A3_T07_EXIT_ROUTE', inspected);
      const readyToLeave = missingRequiredIds.length === 0 && exitPath !== null;
      actions.push({
        actionId: 'A3_T07_LEAVE_SITE', kind: 'story', target: 'A3_EXIT', label: '与小月一起离开旧址',
        state: readyToLeave ? 'ready' : 'blocked',
        reason: readyToLeave ? undefined : missingRequiredIds.length ? blockedForwardHint : '先沿走廊回到能通往出口的位置。',
        relatedMaterials: findMaterialLinks(missingRequiredIds),
        onActivate: () => {
          if (!exitPath || !exitPath.every((id) => manager.enterAct3Lens(id))) return;
          manager.leaveAct3Stage();
          setHotspotId(null);
        },
      });
    }
  } else {
    actions.push({
      actionId: `A3_${stage}_LEAVE_AND_CONTINUE`, kind: 'story', target: nextStage ?? undefined,
      label: act3StageCompletionLabel(),
      state: missingRequiredIds.length ? 'blocked' : 'ready',
      reason: missingRequiredIds.length ? blockedForwardHint : undefined,
      relatedMaterials: findMaterialLinks(missingRequiredIds),
      onActivate: () => {
        if (missingRequiredIds.length) return;
        manager.confirmAct3Stage();
        manager.advanceAct3Stage();
        setHotspotId(null);
      },
    });
  }

  const locate = (clueId: string) => {
    const root = lensRef.current;
    const marker = root?.querySelector<HTMLElement>(`[data-clue-id="${clueId}"]`)
      ?? root?.querySelectorAll<HTMLElement>('.photo-viewport__fallback button:not(.photo-viewport__retry)')[lens.hotspots.findIndex(item => item.clueId === clueId)];
    if (!marker) return;
    marker.focus({ preventScroll: true });
    marker.classList.add('photo-viewport__marker--hinted');
    window.setTimeout(() => marker.classList.remove('photo-viewport__marker--hinted'), 2200);
  };
  const missing = missingRequiredIds.map(clueId => {
    const entry = hotspotByClue.get(clueId);
    const safePath = entry ? safePathToMissingRequiredClue(clueId) : null;
    if (entry && safePath && canReopenApproachPhoto(safePath, visitedLensIds)) {
      return { clueId, label: `${entry.lensTitle} · ${hotspotLabel(entry.hotspot)}` };
    }
    const path = entry ? findAct3RoutePathToClue(stage, lens.id, clueId, inspected) : null;
    return {
      clueId,
      label: entry?.lensId === lens.id ? hotspotLabel(entry.hotspot) : '尚缺一处必需观察',
      explanation: path === null ? '当前路线尚未抵达；沿可通行地点继续查找。'
        : safePath === null ? '先沿现有路线完成眼前可查看的必需观察，再继续前往。'
          : safePath.length === 0 ? '就在这张照片上；请主动选择黄色热点查看。'
            : '可沿现有地点路线前往；抵达后仍需主动查看热点。',
    };
  });
  const notes = <FieldNotes wide={wide} lens={lens} lensTitle={lensTitle} lensDescription={lensDescription}
    intro={doc.intro} narrationRead={readNarrationLensIds.has(lens.id)}
    onRead={() => setReadNarrationLensIds(previous => new Set(previous).add(lens.id))}
    showWordLists={stage === 'T05' && state.game.flags.FLAG_A3_13ACK_PAPER_FOUND === true}
    inspected={inspected} missing={missing} completedRequiredCount={completedRequiredCount}
    samePlaceCount={samePlaceLenses.length} samePlaceLensIndex={samePlaceLensIndex}
    photoObservationNote={wide ? (pendingPhotoRequiredCount || pendingPhotoRouteOnlyCount
      ? '用“定位”找到光圈，点击或按回车查看。'
      : missingRequiredIds.length ? '本图没有遗漏的必需观察，可以沿路线继续寻找。' : '本段必需观察已齐。') : photoObservationNote} hotspotRole={hotspotRole} hotspotLabel={hotspotLabel}
    openRelatedMaterial={openRelatedMaterial} onLocate={locate} />;
  // The optional look back into the previous classroom isn't the final photo.
  const mainPath = doc.lenses.filter(item => item.id !== 'LENS_A3_T03_000');
  const photoNumber = mainPath.indexOf(lens) + 1;
  const movement = act3MovementForStage(stage);
  const revealBeat = (
    (stage === 'T04' && lens.id === 'LENS_A3_T04_005' && inspected.includes('CLUE_A3_T04_PAPER_EDGE'))
    || (stage === 'T05' && lens.id === 'LENS_A3_T05_005' && inspected.includes('CLUE_A3_T05_PAPER_EDGE'))
    || (stage === 'T06' && lens.id === 'LENS_A3_T06_006' && inspected.includes('CLUE_A3_T06_HOOKS'))
    || (stage === 'T06' && lens.id === 'LENS_A3_T06_007' && inspected.includes('CLUE_A3_T06_SHRINE'))
    || (stage === 'T07' && lens.id === 'LENS_A3_T07_007' && inspected.includes('CLUE_A3_T07_NOTEBOOK_PICKUP'))
  );
  const pendingPhotoRoleSummary = [
    ...(pendingPhotoRequiredCount > 0 ? [`${pendingPhotoRequiredCount}处阶段必需观察`] : []),
    ...(pendingPhotoRouteOnlyCount > 0 ? [`${pendingPhotoRouteOnlyCount}处路线依据`] : []),
    ...(pendingPhotoOptionalCount > 0 ? [`${pendingPhotoOptionalCount}处可选观察`] : []),
  ].join('、');
  const conciseStatus = unobservedPhotoHotspotCount > 0
    ? `${pendingPhotoRoleSummary ? `本图${pendingPhotoRoleSummary}待看` : `本图待看${unobservedPhotoHotspotCount}处`} · ${missingRequiredIds.length ? `本阶段还差${missingRequiredIds.length}项` : '本阶段必需观察已齐'}`
    : missingRequiredIds.length > 0
      ? `本图已清 · 本阶段还差${missingRequiredIds.length}项`
      : stage === 'T07' && state.game.flags.FLAG_A3_SITE_EXITED === true
        ? '本图已清 · 旧址调查已收束'
        : '本图已清 · 本阶段必需观察已齐';
  return <InvestigationShell
    className={`act3-investigation investigation-shell--exploration ${wide ? 'scene-chrome field-cinema' : 'investigation-shell--act3-photo-stage'} act3-investigation--${act3MovementClassForStage(stage)}`}
    photoStage={!wide}
    exitLabel={wide ? '返回桌面' : undefined}
    sceneDialogOpen={wide && Boolean(lensHotspot)}
    ariaLabel="第三幕调查"
    actLabel={`第三幕 · ${movement}`}
    locationLabel={lensPlace}
    contextLabel={samePlaceLenses.length > 1 ? `同名现场照片 ${samePlaceLensIndex} / ${samePlaceLenses.length}` : STANCE_LABEL[lens.stance]}
    objective={stage === 'T07' && state.game.flags.FLAG_A3_SITE_EXITED === true
      ? '已和小月离开旧址，手边的笔记还有内容可读。'
      : act3ObjectiveFor(stage, inspected)}
    helpText={wide
      ? '点击光圈或按回车查看线索。“现场记录”可定位未查看的线索。滚轮缩放，放大后拖动或用方向键平移。按 Esc 返回现场。'
      : '滚轮或双指放大画面；放大后可拖动查看上下左右，方向键也可平移。“全图查看”显示完整原图，“复位”恢复默认视图。热点只在主动点击或按回车后记录。观察弹层可用 Esc、关闭按钮或点击遮罩返回。'}
    actions={wide ? undefined : actions}
    operationTools={wide ? <FieldTrail actions={actions} lensId={lens.id} notes={notes}
      status={conciseStatus} onOpenMaterial={openRelatedMaterial} /> : undefined}
    statusMessage={wide ? undefined : conciseStatus}
    onExit={onReturnToDesktop ?? (() => {})}
    onOpenMaterial={(_actionId, materialId) => openRelatedMaterial(materialId)}
  >
    <div ref={lensRef} className="act3-investigation__lens" inert={wide && Boolean(lensHotspot)} data-act3-stage={stage} data-asset-id={lens.assetId} data-observation-stance={lens.stance} data-field-framing={framing}>
        {wide && fit === 'contain' && displayedPhotoSrc && <div className="field-ambient" aria-hidden="true"
          style={{ backgroundImage: `url("${displayedPhotoSrc}")` }} />}
        <Act3PhotoViewport sceneKey={lens.id} imageUrl={displayedPhotoSrc} imageAlt={lensTitle} hotspots={photoHotspots} routes={[]} fit={fit} transitionDirection={exitView ? 'fade' : lens.stance === 'crouch' ? 'back' : 'forward'} explorationMode={useWidePhoto || useFullScene} revealBeat={revealBeat || exitView} quietHotspotLabels compactMobileControls={!wide} matchMobilePhotoAspect pointerSpotlight onImageError={() => {
          if (useFullScene || useWidePhoto) setWideFailureAssetId(lens.assetId);
          else setOriginalFailureAssetId(lens.assetId);
        }} onImageRetry={() => {
          if (wide) lensRef.current?.querySelector<HTMLElement>('.photo-viewport__frame')?.focus({ preventScroll: true });
          setWideFailureAssetId(null);
          setOriginalFailureAssetId(null);
          setPhotoRetry((attempt) => attempt + 1);
        }} imageOverlay={useWidePhoto && assetSrc ? <WidePhotoOriginal source={assetSrc} onError={() => setOriginalFailureAssetId(lens.assetId)} fadeEdges={shouldFadeWidePhotoEdges(lens.assetId)} /> : act3StoryMarkOverlay} />
        <div className="act3-investigation__scene-caption">
        {wide && <div className="field-caption__index" aria-label="现场照片位置">
          <span>{photoNumber ? String(photoNumber).padStart(2, '0') : '回望'}</span>
          <div aria-hidden="true">{mainPath.map(item => <i key={item.id} data-current={item.id === lens.id} data-visited={visitedLensIds.includes(item.id)} />)}</div>
          <span>{String(mainPath.length).padStart(2, '0')}</span>
          <span>{STANCE_LABEL[lens.stance]}</span>
        </div>}
        <FilmSubtitle text={lensDescription} />
        {exitView && <figure className="act3-investigation__departure-note">
          {assetLoader.get('IMG_A3_DETAIL_T07_NOTEBOOK_PICKUP')?.src && <img src={assetLoader.get('IMG_A3_DETAIL_T07_NOTEBOOK_PICKUP')?.src} alt="" />}
          <figcaption>带走了消防栓后包好的笔记。</figcaption>
        </figure>}
        {hintAvailable && pendingPhotoHotspots.length > 0 && <button type="button" className="act3-investigation__hint-button" onClick={(event) => {
          locate(pendingPhotoHotspots[0].clueId);
          if (!wide) event.currentTarget.focus({ preventScroll: true });
        }}>需要提示？</button>}
        </div>
        {!wide && notes}
    </div>
    {lensHotspot && <InvestigationDetail title={act3HotspotActionLabel(stage, lensHotspot.clueId, lensHotspot.label, inspected)} onClose={() => setHotspotId(null)} fallbackFocus={() => document.querySelector<HTMLElement>(`[data-clue-id="${lensHotspot.clueId}"]`) ?? [...document.querySelectorAll<HTMLButtonElement>('.photo-viewport__fallback button')].find((button) => button.textContent === act3HotspotActionLabel(stage, lensHotspot.clueId, lensHotspot.label, inspected)) ?? null}>
      {/* A34-NARRATIVE-0001 D-3：热点详情只讲这一件物品。
          没有正文时宁可说明缺什么，也不回退到整段镜头说明。 */}
      <ClueDetailEvidence
        stage={stage}
        hotspot={lensHotspot}
        lens={lens}
        sceneSrc={assetSrc}
        photoPoint={act3PhotoLayout[lens.id]?.[lensHotspot.clueId]}
      />
      {lensHotspot.observation
        ? <p>{lensHotspot.observation}</p>
        : <p className="act3-investigation__empty">这里暂时没有可记的观察文字。</p>}
      <p>这项观察已记入调查记录。</p>
    </InvestigationDetail>}
  </InvestigationShell>;
}
