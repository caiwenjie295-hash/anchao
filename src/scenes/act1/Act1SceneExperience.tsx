import { useEffect, useRef, useState } from 'react';
import { assetLoader } from '../../core/assetLoader';
import { useInvestigationProgress } from '../../components/InvestigationProgressContext';
import { stateManager } from '../../core/stateManager';
import type { AppState } from '../../core/types';
import { act1Scenes, hotspotsBySceneId, sceneById, type SceneHotspot, type SceneRecord } from '../../data/sceneData';
import { SceneClueFocus } from './SceneClueFocus';
import { useCurtainExit } from '../../components/scenePolish/useCurtainExit';
import { optionalEnvironmentHint, scenePhotoGuidance } from './act1InteractionGuidance';
import { PhotoViewport, type PhotoMarker } from '../../components/PhotoViewport';
import './act1InteractionGuidance.css';
import { FilmSubtitle } from '../../design/photoInteractions/FilmSubtitle';
import { centerPhotoMarkerOnWideCanvas, centerPhotoPositionOnWideCanvas, fullScenePhoto, fullSceneStoryMarkPosition, mapHotspotsToFullScene, shouldUseWideScenePhoto, wideScenePhoto } from '../../design/photoInteractions/wideScenePhoto';
import { WidePhotoOriginal } from '../../design/photoInteractions/WidePhotoOriginal';

const startScene = act1Scenes[0];

type SceneTransitionRunner = (action: () => void) => void;

function SceneTransition({ onSceneTransition, onCancelJourneyIntro }: { onSceneTransition?: SceneTransitionRunner; onCancelJourneyIntro?: () => void }) {
  const progressContext = useInvestigationProgress();
  const { closing, beginExit } = useCurtainExit(() => (onSceneTransition ?? ((action) => action()))(() => stateManager.startJourney(startScene.id)), 520);
  return (
    <section className={`journey-transition scene-polish-curtain${closing ? ' journey-transition--closing scene-polish-curtain--closing' : ''}`} style={closing ? { animationDuration: '520ms' } : undefined} aria-label="前往鸡公岭" onKeyDown={(event) => {
      if (event.key !== 'Escape' || closing || !onCancelJourneyIntro) return;
      event.preventDefault();
      event.stopPropagation();
      onCancelJourneyIntro();
    }}>
      {progressContext && <button type="button" className="investigation-progress-trigger journey-transition__progress-trigger" aria-label="打开调查进度" onClick={(event) => progressContext.openProgress(event.currentTarget)}>调查进度</button>}
      <div className="journey-transition__copy">
        <p>{startScene.journeyIntro}</p>
        <button type="button" autoFocus disabled={closing} onClick={() => beginExit()}>前往鸡公岭</button>
        {onCancelJourneyIntro && <button type="button" className="journey-transition__cancel" disabled={closing} onClick={onCancelJourneyIntro}>暂不出发，返回资料</button>}
      </div>
    </section>
  );
}

function SceneView({ state, scene, onSceneTransition, onReturnToDesktop }: { state: AppState; scene: SceneRecord; onSceneTransition?: SceneTransitionRunner; onReturnToDesktop?: () => void }) {
  const progressContext = useInvestigationProgress();
  const [activeHotspot, setActiveHotspot] = useState<SceneHotspot | null>(null);
  const focusReturnClueId = useRef<string | null>(null);
  const [backgroundRetry, setBackgroundRetry] = useState(0);
  const [wideFailureAssetId, setWideFailureAssetId] = useState<string | null>(null);
  const [originalFailureAssetId, setOriginalFailureAssetId] = useState<string | null>(null);
  const [hintReady, setHintReady] = useState(false);
  const hotspots = hotspotsBySceneId.get(scene.id) ?? [];
  const rawPhotoMarkers: PhotoMarker[] = hotspots.map((hotspot) => ({
    id: hotspot.id,
    label: hotspot.label,
    ariaLabel: `查看${hotspot.label}`,
    x: (hotspot.position.x + hotspot.position.width / 2) / 100,
    y: (hotspot.position.y + hotspot.position.height / 2) / 100,
    region: { width: hotspot.position.width / 100, height: hotspot.position.height / 100 },
    presentation: hotspot.hotspotKind === 'graffiti' || hotspot.hotspotKind === 'aw-mark' ? 'focus-box' : 'pin',
    onActivate: () => inspect(hotspot),
  }));
  const inspectedHotspotIds = state.modules.scene.inspectedHotspotIds;
  const pendingHotspots = hotspots.filter((hotspot) => !inspectedHotspotIds.includes(hotspot.id));
  useEffect(() => {
    setHintReady(false);
    if (pendingHotspots.length === 0) return;
    const timer = window.setTimeout(() => setHintReady(true), 20_000);
    return () => window.clearTimeout(timer);
  }, [scene.id, hotspots.length]);
  useEffect(() => {
    const clueId = focusReturnClueId.current;
    if (activeHotspot || !clueId) return;
    focusReturnClueId.current = null;
    [...document.querySelectorAll<HTMLButtonElement>('[data-clue-id]')]
      .find((button) => button.dataset.clueId === clueId)
      ?.focus();
  }, [activeHotspot]);
  const background = assetLoader.get(scene.backgroundAssetId)?.src;
  const fullSceneBackground = fullScenePhoto(scene.backgroundAssetId);
  const useFullSceneBackground = Boolean(fullSceneBackground) && wideFailureAssetId !== scene.backgroundAssetId;
  const wideBackground = wideScenePhoto(scene.backgroundAssetId);
  const useWideBackground = !useFullSceneBackground && shouldUseWideScenePhoto({ wideAvailable: Boolean(wideBackground), wideFailed: wideFailureAssetId === scene.backgroundAssetId, originalFailed: originalFailureAssetId === scene.backgroundAssetId });
  const visibleBackground = useFullSceneBackground ? fullSceneBackground : useWideBackground ? wideBackground : background;
  const photoMarkers = useFullSceneBackground
    ? mapHotspotsToFullScene(scene.backgroundAssetId, rawPhotoMarkers)
    : useWideBackground ? rawPhotoMarkers.map(centerPhotoMarkerOnWideCanvas) : rawPhotoMarkers;
  const storyMarks = hotspots.filter((hotspot) => ['graffiti', 'aw-mark', 'bu-mark'].includes(hotspot.hotspotKind));
  const photoStoryMarkOverlay = useWideBackground && background
    ? <WidePhotoOriginal source={background} onError={() => setOriginalFailureAssetId(scene.backgroundAssetId)}>{storyMarks.map((mark) => { const position = centerPhotoPositionOnWideCanvas(mark.position); return <span key={mark.id} className="wide-photo-original__mark" style={{ left: `${position.x + position.width / 2}%`, top: `${position.y + position.height / 2}%` }} aria-hidden="true">{mark.label}</span>; })}</WidePhotoOriginal>
    : storyMarks.length > 0 && background
      ? <div className="act1-scene__story-marks" aria-hidden="true">{storyMarks.map((mark) => {
        const point = useFullSceneBackground ? fullSceneStoryMarkPosition(scene.backgroundAssetId, mark.id) : undefined;
        const x = point?.x ?? (mark.position.x + mark.position.width / 2) / 100;
        const y = point?.y ?? (mark.position.y + mark.position.height / 2) / 100;
        return <span key={mark.id} className="wide-photo-original__mark" style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>{mark.label}</span>;
      })}</div>
      : undefined;
  const flags = state.game.flags;
  const photoCaptured = scene.capturePhotoId !== null && state.modules.scene.capturedPhotoIds.includes(scene.capturePhotoId);
  const photoGuidance = scenePhotoGuidance(scene, hotspots, state);
  const canCapture = photoGuidance?.canCapture ?? false;
  const optionalHint = optionalEnvironmentHint(hotspots);
  const canLeave = scene.requiredFlagIds.every((flagId) => flags[flagId] === true);
  const continueReason = canLeave ? '' : photoGuidance?.continueReason || scene.blockedObservation || '还有一项现场记录未完成，完成后才能继续。';
  const next = scene.nextSceneId ? sceneById.get(scene.nextSceneId) : null;
  const { closing, beginExit } = useCurtainExit(() => (onSceneTransition ?? ((action) => action()))(() => {
    if (next) stateManager.enterScene(next.id);
    else stateManager.finishJourney(scene.id);
  }));
  const inspect = (hotspot: SceneHotspot) => {
    focusReturnClueId.current = hotspot.id;
    stateManager.inspectSceneHotspot(hotspot.id);
    setActiveHotspot(hotspot);
  };
  const leave = () => {
    if (canLeave) beginExit();
  };
  return (
    <section className={`act1-scene${closing ? ' act1-scene--closing scene-polish-curtain--closing' : ''}`} aria-label={`${scene.title}场景`}>
      <header className="act1-scene__header">
        <div><p className="act1-scene__eyebrow">鸡公岭</p><h1>{scene.title}</h1></div>
        <div className="act1-scene__header-actions">
          <details className="act1-scene__more"><summary>更多</summary><div>
            <p className="act1-scene__progress" aria-label={`当前位置：${scene.title}`}>{act1Scenes.findIndex((item) => item.id === scene.id) + 1} / {act1Scenes.length}</p>
            {optionalHint && <p className="act1-scene__more-hint">{optionalHint}</p>}
            {onReturnToDesktop && <button type="button" className="act1-scene__return" aria-label="返回桌面，稍后继续现场调查" onClick={() => beginExit(onReturnToDesktop)}>返回桌面</button>}
            {progressContext && <button type="button" className="investigation-progress-trigger act1-scene__progress-trigger" aria-label="打开调查进度" onClick={(event) => progressContext.openProgress(event.currentTarget)}>调查进度</button>}
          </div></details>
        </div>
      </header>
      <div className={`act1-scene__canvas act1-scene__canvas--${scene.visualVariant}${visibleBackground ? ' act1-scene__canvas--image' : ''}`} data-asset-id={scene.backgroundAssetId}>
        {visibleBackground ? <PhotoViewport sceneKey={scene.id} imageUrl={`${visibleBackground}${backgroundRetry ? `${visibleBackground.includes('?') ? '&' : '?'}retry=${backgroundRetry}` : ''}`} imageAlt={scene.title} hotspots={photoMarkers} routes={[]} fit={useWideBackground || useFullSceneBackground ? 'adaptive' : 'contain'} quietHotspotLabels pointerSpotlight onImageError={() => { if (useWideBackground || useFullSceneBackground) setWideFailureAssetId(scene.backgroundAssetId); else setOriginalFailureAssetId(scene.backgroundAssetId); }} onImageRetry={() => { setWideFailureAssetId(null); setOriginalFailureAssetId(null); setBackgroundRetry((attempt) => attempt + 1); }} imageOverlay={photoStoryMarkOverlay}><FilmSubtitle text={scene.ambience} /></PhotoViewport> : <><div className="act1-scene__atmosphere" aria-hidden="true" />
          <div className="scene-image-fallback"><p role="status">场景照片暂不可用。你仍可查看下面的文字线索与观察记录。</p>
            <div className="scene-image-fallback__hotspots" role="group" aria-label="场景线索与观察位置">{hotspots.map((hotspot) => <button key={hotspot.id} data-clue-id={hotspot.id} type="button" aria-label={`查看线索：${hotspot.label}`} onClick={() => inspect(hotspot)}>{hotspot.label}</button>)}</div>
          </div>
        </>}
        {visibleBackground && <p className="act1-scene__instruction">点选线索查看 · Tab 后按 Enter · 滚轮缩放</p>}
      </div>
      <details className="act1-scene__detail"><summary>{activeHotspot ? '查看观察记录' : '场景说明与记录'}</summary>
        <div>{activeHotspot ? <><h2>已观察</h2><p>“{activeHotspot.label}”的观察记录已打开；已知线索可再次点击回看。</p></> : <><h2>场景记录</h2><p>{scene.description}</p></>}<p className="act1-scene__detail-guide">寻找线索：点击或 Tab 选择后按 Enter；滚轮缩放，放大后可拖动或用方向键查看。</p></div>
      </details>
      <footer className="act1-scene__footer">
        <div className="act1-scene__actions">
          {hintReady && pendingHotspots.length > 0 && <button type="button" className="act1-scene__hint-button" onClick={(event) => {
            const hintButton = event.currentTarget;
            const pending = pendingHotspots[0];
            const marker = [...document.querySelectorAll<HTMLElement>('[data-clue-id]')].find((item) => item.dataset.clueId === pending.id)
              ?? document.querySelectorAll<HTMLElement>('.photo-viewport__fallback button')[hotspots.indexOf(pending)];
            if (!marker) return;
            marker.focus({ preventScroll: true });
            hintButton.focus({ preventScroll: true });
            marker.classList.add('photo-viewport__marker--hinted');
            window.setTimeout(() => marker.classList.remove('photo-viewport__marker--hinted'), 2200);
          }}>需要提示？</button>}
          {scene.capturePhotoId !== null && <>
            <p id={`scene-photo-guidance-${scene.id}`} className="act1-interaction-guidance__photo" role="status">{photoGuidance?.reason}</p>
            <button type="button" className="scene-camera" aria-describedby={`scene-photo-guidance-${scene.id}`} disabled={!canCapture} onClick={() => stateManager.captureScenePhoto(scene.id, scene.capturePhotoId!)}>{photoGuidance?.buttonLabel ?? (photoCaptured ? '照片已保存' : '拍一张')}</button>
          </>}
          <button type="button" className="scene-continue" disabled={!canLeave} onClick={leave}>{scene.continueLabel}</button>
          {!canLeave && <span className="scene-continue__hint act1-interaction-guidance__continue" role="status">{continueReason}</span>}
        </div>
      </footer>
      {activeHotspot && <SceneClueFocus
        hotspot={activeHotspot}
        imageSrc={activeHotspot.imageAssetId && assetLoader.isAvailable(activeHotspot.imageAssetId) ? assetLoader.get(activeHotspot.imageAssetId)?.src : undefined}
        backgroundSrc={visibleBackground}
        cropFocusPoint={useFullSceneBackground || useWideBackground ? (() => {
          const marker = photoMarkers.find((item) => item.id === activeHotspot.id);
          return marker ? { x: marker.x, y: marker.y } : undefined;
        })() : undefined}
        onClose={() => setActiveHotspot(null)}
      />}
    </section>
  );
}

export function Act1SceneExperience({ state, onSceneTransition, onReturnToDesktop, onCancelJourneyIntro }: { state: AppState; onSceneTransition?: SceneTransitionRunner; onReturnToDesktop?: () => void; onCancelJourneyIntro?: () => void }) {
  if (state.game.phase === 'F' && !state.modules.scene.journeyStarted) return <SceneTransition onSceneTransition={onSceneTransition} onCancelJourneyIntro={onCancelJourneyIntro} />;
  const currentId = state.modules.scene.currentSceneId;
  const scene = currentId ? sceneById.get(currentId) : null;
  return scene ? <SceneView key={scene.id} state={state} scene={scene} onSceneTransition={onSceneTransition} onReturnToDesktop={onReturnToDesktop} /> : null;
}
