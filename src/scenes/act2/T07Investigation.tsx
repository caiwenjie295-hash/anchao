import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type MouseEvent } from 'react';
import { DoubleSSymbol } from '../../components/DoubleSSymbol';
import { InvestigationShell } from '../../components/investigation/InvestigationShell';
import { T07FinaleCurtain } from '../../components/scenePolish/T07FinaleCurtain';
import { assetLoader } from '../../core/assetLoader';
import { investigationAudio, readInvestigationAudioPreference, writeInvestigationAudioPreference } from '../../media/investigationAudio';
import { StateManager, stateManager as defaultManager } from '../../core/stateManager';
import { useAppSelector } from '../../core/hooks/useAppSelector';
import { equalAct2T07EntrySnapshot, equalAct2T07Snapshot, selectAct2T07EntrySnapshot, selectAct2T07Snapshot } from '../../core/store/selectors';
import { act2T07, act2T06RecapPages, keyFrameById, type T07KeyFrame } from '../../data/act2T07Data';
import { FrameVisual, formatMediaStamp, t07ExteriorPhoto } from './t07ArchiveMedia';
import { T07ArchivePlayer, type T07Screenshot } from './T07ArchivePlayer';
import { T07ArchiveComparison } from './T07ArchiveComparison';
import { T07Crop, T07MatchReveal, T07SnapshotFlight, type EvidenceCrop } from './T07ArchiveMotion';
import { t07ArchiveFlow } from './t07ArchiveFlow';
import '../../act2/t07Finale.css';
import '../../act2/t07Cinema.css';

export const ACT2_T07_ENTRY_LABEL = act2T07.entryLabel;
export const ACT2_T07_RESUME_LABEL = act2T07.resumeLabel;

const { video, comparison, inference, trip, finale } = act2T07;
const photo = act2T07.materials.find((material) => material.id === act2T07.photoMaterialId)!;
const interview = act2T07.materials.find((material) => material.id === video.materialId)!;
const photoMark = { x: .945, y: .945 };
const photoAsset = assetLoader.get(photo.imageId)?.src;

type Speech = { text: string; sequence: number; duration: number };
type SnapshotFlight = { frameId: string; source: string; from: DOMRectReadOnly };

export interface T07InvestigationProps { manager?: StateManager; onReturnToDesktop?: () => void; onEnterAct3?: () => void }

export function T07Investigation({ manager = defaultManager, onReturnToDesktop, onEnterAct3 }: T07InvestigationProps) {
  const state = useAppSelector(manager, selectAct2T07Snapshot, equalAct2T07Snapshot);
  const [viewport] = useState(() => typeof window === 'undefined' ? undefined : window.matchMedia?.('(min-width: 960px) and (min-height: 630px)'));
  const [wide, setWide] = useState(() => viewport?.matches ?? false);
  useEffect(() => {
    const resize = () => setWide(viewport?.matches ?? false);
    viewport?.addEventListener?.('change', resize);
    return () => viewport?.removeEventListener?.('change', resize);
  }, [viewport]);
  const [flow, dispatch] = useReducer(t07ArchiveFlow, { screen: 'archive' });
  const [photoAvailable, setPhotoAvailable] = useState(false);
  const [selectedFrameId, setSelectedFrameId] = useState<string | undefined>();
  const [screenshotSources, setScreenshotSources] = useState<Record<string, string>>({});
  const [snapshotFlight, setSnapshotFlight] = useState<SnapshotFlight | null>(null);
  const [matchCrops, setMatchCrops] = useState<readonly [EvidenceCrop, EvidenceCrop] | null>(null);
  const [enlargedFrame, setEnlargedFrame] = useState<T07KeyFrame | null>(null);
  const [speech, setSpeech] = useState<Speech | null>(null);
  const [onRoad, setOnRoad] = useState(false);
  const [assist, setAssist] = useState(false);
  const [cueIndex, setCueIndex] = useState(0);
  const [finaleOpen, setFinaleOpen] = useState(false);
  const [ambience, setAmbience] = useState(false);
  const [ambienceStatus, setAmbienceStatus] = useState(() => readInvestigationAudioPreference()
    ? '已记住你上次的选择，本次点按后播放。' : '环境声已关闭，可以无声阅读。');

  const view = useRef<HTMLDivElement>(null);
  const photoArticle = useRef<HTMLElement>(null);
  const photoMarkButton = useRef<HTMLButtonElement>(null);
  const thumbTarget = useRef<HTMLButtonElement>(null);
  const evidenceTarget = useRef<HTMLSpanElement>(null);
  const tripAction = useRef<HTMLButtonElement>(null);
  const focusAfterBack = useRef(false);
  const backToPhoto = useRef(false);
  const focusNotebook = useRef(false);
  const speechTimeout = useRef<number | undefined>(undefined);
  const speechCount = useRef(0);
  const resumedTime = useRef(0);
  const waitingForCapture = useRef(0);
  const roadHintShown = useRef(false);
  const weakFrameHintShown = useRef(false);
  const previousZoomTrigger = useRef<HTMLButtonElement | null>(null);
  const shotDialog = useRef<HTMLElement>(null);

  const flags = state.game.flags;
  const t07 = state.modules.act2Research.t07;
  const photoConfirmed = flags.FLAG_A2_PROMO_PHOTO_SS_FOUND === true;
  const templeConfirmed = flags.FLAG_A2_TEMPLE_FRAME_FOUND === true;
  const locationInferred = flags.FLAG_A2_QIMING_LOCATION_INFERRED === true;
  const tripPlanned = flags.FLAG_A2_SECOND_TRIP_PLANNED === true;
  const complete = flags.FLAG_A2_COMPLETE === true;
  const merging = flow.screen === 'merging';
  const videoEvidenceFiled = templeConfirmed && !merging;
  const reducedMotion = state.settings.reducedMotion || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);
  const canAnimate = !reducedMotion && typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';
  const capturedFrames = useMemo(() => t07.capturedFrameIds.flatMap((id) => {
    const frame = keyFrameById.get(id);
    return frame ? [frame] : [];
  }), [t07.capturedFrameIds]);
  const capturedMatch = capturedFrames.find((frame) => frame.supportsExteriorMatch);
  const activeFrame = 'frameId' in flow ? keyFrameById.get(flow.frameId) : undefined;
  const selectedId = selectedFrameId ?? capturedFrames.at(-1)?.id;
  const recap = useMemo(() => act2T06RecapPages.filter((page) => state.modules.browser.visitedPageIds.includes(page.id)), [state.modules.browser.visitedPageIds]);
  const objective = locationInferred ? '和小月商量第二次进山。'
    : !flags.FLAG_A2_PROMO_VIDEO_FOUND ? '在启明旧站的媒体报道里找到创始人的采访。'
      : !templeConfirmed ? '截下可疑画面，再与第一次徒步拍下的照片核对。' : '回看校门合影，记下照片中的标记。';

  const say = useCallback((text: string, duration = 4400) => {
    window.clearTimeout(speechTimeout.current);
    setSpeech({ text, sequence: ++speechCount.current, duration });
    speechTimeout.current = window.setTimeout(() => setSpeech(null), duration);
  }, []);

  useEffect(() => () => {
    window.clearTimeout(speechTimeout.current);
    investigationAudio.stop();
  }, []);

  useEffect(() => {
    if (flow.screen !== 'archive' || flags.FLAG_A2_PROMO_VIDEO_FOUND) return;
    const timer = window.setTimeout(() => say('找找他们有没有接受过采访。'), 720);
    return () => window.clearTimeout(timer);
  }, [flags.FLAG_A2_PROMO_VIDEO_FOUND, flow.screen, say]);

  useEffect(() => {
    if (flow.screen !== 'video' || !onRoad || roadHintShown.current || weakFrameHintShown.current) return;
    const timer = window.setTimeout(() => {
      roadHintShown.current = true;
      say('这条路看着有点眼熟。', 4000);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [flow.screen, onRoad, say]);

  useEffect(() => {
    if (flow.screen !== 'video' || capturedMatch || assist) return;
    const startedAt = performance.now();
    const timer = window.setTimeout(() => setAssist(true), Math.max(0, 45000 - waitingForCapture.current));
    return () => {
      window.clearTimeout(timer);
      waitingForCapture.current += performance.now() - startedAt;
    };
  }, [assist, capturedMatch, flow.screen]);

  // An old save can already contain both source records without the location note.
  useEffect(() => {
    if (photoConfirmed && templeConfirmed && !locationInferred) manager.inferAct2T07Location();
  }, [manager, photoConfirmed, templeConfirmed, locationInferred]);

  const page = merging ? 'compare' : flow.screen;
  useLayoutEffect(() => {
    if (view.current) view.current.scrollTop = 0;
    if (backToPhoto.current && page === 'archive') {
      backToPhoto.current = false;
      photoArticle.current?.scrollIntoView?.({ block: 'nearest' });
      (photoMarkButton.current ?? photoArticle.current)?.focus({ preventScroll: true });
      return;
    }
    if (focusNotebook.current && page === 'archive' && tripAction.current) {
      focusNotebook.current = false;
      tripAction.current.focus({ preventScroll: true });
      return;
    }
    if (focusNotebook.current && page === 'archive') {
      focusNotebook.current = false;
      (photoMarkButton.current ?? photoArticle.current)?.focus();
      return;
    }
    if (page === 'archive' && focusAfterBack.current) {
      view.current?.querySelector<HTMLButtonElement>('.t07-finale__video-open')?.focus();
    } else if (page === 'video' && focusAfterBack.current) {
      view.current?.querySelector<HTMLButtonElement>('[data-action-id="A2_T07_COMPARE_CAPTURE"]')?.focus();
    } else {
      view.current?.querySelector<HTMLElement>('[data-view-focus]')?.focus({ preventScroll: true });
    }
    focusAfterBack.current = false;
  }, [page]);

  useEffect(() => {
    if (tripPlanned && !complete) {
      setFinaleOpen(true);
      setCueIndex(reducedMotion ? finale.cues.length - 1 : 0);
    }
  }, [tripPlanned, complete, reducedMotion]);

  useEffect(() => {
    if (!finaleOpen || reducedMotion || complete) return;
    const timer = window.setInterval(() => setCueIndex((index) => Math.min(index + 1, finale.cues.length - 1)), 2400);
    return () => window.clearInterval(timer);
  }, [finaleOpen, complete, reducedMotion]);

  useEffect(() => {
    if (enlargedFrame) shotDialog.current?.querySelector<HTMLButtonElement>('button')?.focus();
    else if (previousZoomTrigger.current) {
      previousZoomTrigger.current.focus();
      previousZoomTrigger.current = null;
    }
  }, [enlargedFrame]);

  const toggleAmbience = () => {
    if (ambience) {
      investigationAudio.stop();
      setAmbience(false);
      writeInvestigationAudioPreference(false);
      setAmbienceStatus('环境声已关闭，可以无声阅读。');
      return;
    }
    if (!investigationAudio.setEnabled(true)) {
      setAmbienceStatus('当前浏览器无法播放环境声，可以无声阅读。');
      return;
    }
    setAmbience(true);
    writeInvestigationAudioPreference(true);
    investigationAudio.play('keyboard');
    setAmbienceStatus('环境声正在播放。');
  };

  const leaveInvestigation = () => {
    investigationAudio.stop();
    setAmbience(false);
    onReturnToDesktop?.();
  };

  const openVideo = () => {
    window.clearTimeout(speechTimeout.current);
    setSpeech(null);
    manager.viewAct2T07Material(video.materialId);
    dispatch({ type: 'open-video' });
  };

  const confirmPhoto = () => {
    if (!photoAvailable || photoConfirmed) return;
    manager.viewAct2T07Material(photo.id);
    manager.confirmAct2T07PhotoSymbol();
    if (templeConfirmed) manager.inferAct2T07Location();
    say(templeConfirmed ? '合影里的双 S，和视频里的石门……他们真的去过破庙附近。' : '这个双 S 标记……先记下来。');
  };

  const capture = ({ frame, timeMs, source, from }: T07Screenshot) => {
    manager.captureAct2T07Frame(frame.id, timeMs);
    if (!manager.getState().modules.act2Research.t07.capturedFrameIds.includes(frame.id)) return;
    setSelectedFrameId(frame.id);
    if (source) setScreenshotSources((current) => ({ ...current, [frame.id]: source }));
    const still = source ?? assetLoader.get(frame.imageId)?.src;
    if (canAnimate && from && still) setSnapshotFlight({ frameId: frame.id, source: still, from });
  };

  const compareShot = (id: string) => {
    const frame = capturedFrames.find((item) => item.id === id);
    if (!frame) return;
    setSnapshotFlight(null);
    dispatch({ type: 'compare-shot', frameId: id });
    if (frame.supportsExteriorMatch) {
      window.clearTimeout(speechTimeout.current);
      setSpeech(null);
    } else if (!weakFrameHintShown.current) {
      weakFrameHintShown.current = true;
      say('看看镜头转弯之后。');
    }
  };

  const fileEvidence = () => {
    setMatchCrops(null);
    focusNotebook.current = true;
    dispatch({ type: 'file-evidence' });
    const photoFound = manager.getState().game.flags.FLAG_A2_PROMO_PHOTO_SS_FOUND === true;
    say(photoFound ? '是旧庙的石门。和合影里的双 S 一起看，他们真的去过破庙附近。'
      : '这是旧庙的石门，和我们徒步拍到的是同一处。', 5600);
  };

  const confirmMatch = (crops: readonly [EvidenceCrop, EvidenceCrop]) => {
    if (!activeFrame || flow.screen !== 'compare') return;
    const result = manager.submitAct2T07Comparison(activeFrame.id, comparison.matchFeatureId);
    if (result !== 'recorded' && result !== 'already-recorded') return;
    if (photoConfirmed) manager.inferAct2T07Location();
    dispatch({ type: 'resolve-match' });
    if (canAnimate) setMatchCrops(crops);
    else fileEvidence();
  };

  const reviewPhoto = () => {
    if (flow.screen === 'archive') {
      photoArticle.current?.scrollIntoView?.({ block: 'nearest' });
      (photoMarkButton.current ?? photoArticle.current)?.focus({ preventScroll: true });
      return;
    }
    backToPhoto.current = true;
    setSnapshotFlight(null);
    dispatch({ type: 'show-archive' });
  };

  const closeShot = () => {
    setEnlargedFrame(null);
  };

  const proceedToAct3 = () => {
    investigationAudio.stop();
    setAmbience(false);
    manager.completeAct2T07Finale();
    setFinaleOpen(false);
    onEnterAct3?.();
  };

  const back = () => {
    setSnapshotFlight(null);
    focusAfterBack.current = page !== 'trip';
    focusNotebook.current = page === 'trip';
    dispatch({ type: 'back' });
  };

  const videoCrop = matchCrops?.[1] ?? {
    source: t07ExteriorPhoto, point: comparison.matchAreas.exterior, aspectRatio: 4 / 3,
    magnification: comparison.matchAreas.exterior.magnification,
  };

  return <InvestigationShell ariaLabel="第二幕启明旧站视频调查" className={wide
    ? 'investigation-shell--exploration t07-archive-shell scene-chrome scene-chrome--desk'
    : 'investigation-shell--exploration t07-archive-shell'}
    sceneDialogOpen={Boolean(enlargedFrame || finaleOpen)} photoStage={!wide} exitLabel={wide ? '返回桌面' : undefined} actLabel="第二幕" locationLabel="旧资料对照" contextLabel="城东咖啡馆" objective={objective}
    helpText="视频里按 S 可以截取。核对时可以点击照片，也可以用方向键和回车定位格子，或打开文字核对。"
    onExit={leaveInvestigation}>
    <section className="t07-finale" data-view={page} data-reduced-motion={reducedMotion || undefined} aria-label="第二幕宣传资料调查"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || finaleOpen || event.defaultPrevented) return;
        if (enlargedFrame) { event.stopPropagation(); closeShot(); }
        else if (merging) { event.stopPropagation(); fileEvidence(); }
        else if (flow.screen !== 'archive') { event.stopPropagation(); back(); }
      }}>
      <div className="t07-view" ref={view} inert={Boolean(enlargedFrame || finaleOpen) || undefined}>
        {page === 'archive' && <div className="t07-site">
          <header className="t07-site__head qiming-masthead">
            <b>启明教育</b>
            <nav aria-label="启明旧站栏目"><span>首页</span><span>关于我们</span><strong aria-current="page">媒体报道</strong><span className="t07-unavailable">招聘信息（失效）</span></nav>
          </header>
          <div className="t07-site__wrap">
            <aside className="t07-site__sections" aria-label="媒体中心栏目">
              <strong>媒体报道</strong><span>新闻动态</span><span>教学成果</span><span className="t07-unavailable">荣誉资质（失效）</span>
            </aside>
            <div className="t07-site__main">
              <article ref={photoArticle} tabIndex={-1} className="t07-site__article">
                <h2>校门合影{photoAvailable && <span className="t07-site__photo-hint">
                  {photoConfirmed ? '✓ 已记录标记' : '在照片中查找标记'}
                </span>}</h2>
                <div className="t07-site__row">
                  <FrameVisual assetId={photo.imageId} altText={photo.altText} note={photo.placeholderNote}
                    className="t07-site__photo" onImageAvailabilityChange={setPhotoAvailable}>
                    <button ref={photoMarkButton} className="t07-finale__photo-confirm" type="button" aria-label="记录合影右下角的标记"
                      aria-pressed={photoConfirmed} onClick={confirmPhoto} disabled={!photoAvailable}
                      title={photoConfirmed ? '标记已记入调查笔记' : '记录合影中的标记'}>
                      <DoubleSSymbol className="t07-finale__photo-symbol" label="双 S" />
                    </button>
                  </FrameVisual>
                  <div className="t07-site__meta"><b>启明学校校门前</b><small>家长与学员合影</small></div>
                </div>
              </article>
              <article className="t07-site__article">
                <h2>创始人专访</h2>
                <div className="t07-site__row">
                  <div className="t07-site__cover">
                    <FrameVisual assetId={interview.imageId} altText={interview.altText} note={interview.placeholderNote} />
                    <button type="button" className="t07-finale__video-open" aria-label="打开采访视频" onClick={openVideo}><span aria-hidden="true">▶</span></button>
                  </div>
                  <div className="t07-site__meta">
                    <b>创始人谈办学初衷</b><small>来源 {interview.publisher ?? '启明旧站'}</small>
                    <small>时长 <time>{formatMediaStamp(video.durationMs).split('.')[0]}</time></small>
                  </div>
                </div>
              </article>
              <p className="t07-site__archive-note">{act2T07.promoSurfaceNote}</p>
              {recap.length > 0 && <details className="t07-site__recap"><summary>此前查到的公开资料</summary>
                <ul>{recap.map((item) => <li key={item.id}>{item.headline}</li>)}</ul>
              </details>}
            </div>
          </div>
        </div>}

        {page === 'video' && <div className="t07-desk">
          <header className="t07-desk__bar">
            <button type="button" onClick={back}>← 返回旧站</button>
            <h2>创始人专访</h2><span>{interview.publisher}</span>
          </header>
          <T07ArchivePlayer manager={manager} initialTimeMs={resumedTime.current} frames={capturedFrames} capturedAt={t07.capturedAtMsByFrameId}
            screenshotSources={screenshotSources} selectedId={selectedId} flyingId={snapshotFlight?.frameId} thumbTarget={thumbTarget}
            assist={assist} reducedMotion={reducedMotion} onTimeChange={(position) => { resumedTime.current = position; }}
            onShowRoad={setOnRoad} onCapture={capture} onSelect={setSelectedFrameId} onCompare={compareShot}
            onEnlarge={(id, trigger) => { previousZoomTrigger.current = trigger; setEnlargedFrame(keyFrameById.get(id) ?? null); }} />
        </div>}

        {page === 'compare' && activeFrame && <div className="t07-desk">
          <T07ArchiveComparison key={activeFrame.id} frame={activeFrame} timestamp={t07.capturedAtMsByFrameId[activeFrame.id]}
            screenshot={screenshotSources[activeFrame.id]} matched={activeFrame.supportsExteriorMatch && templeConfirmed} merging={merging}
            onBack={back} onAssist={() => setAssist(true)} onMatch={confirmMatch} />
        </div>}

        {page === 'trip' && <div className="t07-desk">
          <header className="t07-desk__bar"><button type="button" data-view-focus onClick={back}>← 回看资料</button><h2>{trip.title}</h2></header>
          <section className="t07-finale__outcomes" aria-label="地点判断与后续决定">
            <p className="t07-finale__conclusion">{inference.conclusion}</p><p>{inference.caveat}</p>
            <ol className="t07-finale__dialogue">{trip.lines.map((line) => <li key={line.text}><strong>{line.speaker}</strong><span>{line.text}</span></li>)}</ol>
            <FrameVisual assetId={trip.gearImageId} altText={trip.gearAltText} note={trip.gearNote} className="t07-finale__gear" />
            {complete && !onEnterAct3 ? <p>{finale.closingNote}</p> : <button type="button" className="t07-primary" data-action-id="A2_T07_CURRENT_PLAN_TRIP" onClick={() => {
              if (complete) onEnterAct3?.();
              else if (tripPlanned) setFinaleOpen(true);
              else manager.planAct2T07SecondTrip();
            }}>{complete ? '再次进山，调查启明旧址' : tripPlanned ? '继续出发' : trip.confirmLabel}</button>}
          </section>
        </div>}
      </div>

      <footer className="t07-notebook" aria-label="调查笔记" inert={Boolean(enlargedFrame || finaleOpen) || undefined}>
        <strong className="t07-notebook__title">调查笔记</strong>
        <div className="t07-notebook__slots">
          <div className="t07-notebook__slot" data-evidence="photo" data-filled={photoConfirmed}>
            {photoConfirmed ? <><span className="t07-notebook__photo-icon">{photoAsset && <T07Crop crop={{ source: photoAsset, point: photoMark, aspectRatio: 4 / 3, magnification: 4 }} />}<DoubleSSymbol label="双 S" /></span><span>双 S 标记<small>校门合影</small></span></>
              : <><span>合影待记录</span>{videoEvidenceFiled && <button type="button" className="t07-link" onClick={reviewPhoto}>回看合影</button>}</>}
          </div>
          <div className="t07-notebook__slot" data-evidence="video" data-filled={videoEvidenceFiled}>
            {videoEvidenceFiled ? <><T07Crop crop={videoCrop} /><span>石砌开口<small>创始人专访</small></span></>
              : <>{merging && <span className="t07-notebook__landing" ref={evidenceTarget} aria-hidden="true" />}<span>采访待核对</span></>}
          </div>
        </div>
        {locationInferred && !merging && <div className="t07-notebook__conclusion">
          <strong>{inference.conclusion}</strong>
          {page !== 'trip' && <button ref={tripAction} type="button" className={page === 'archive' ? 't07-primary' : 't07-link'} data-action-id="A2_T07_CURRENT_TRIP_CONVERSATION" onClick={() => {
            setSnapshotFlight(null);
            setSpeech(null);
            dispatch({ type: 'open-trip' });
          }}>和小月商量第二次进山</button>}
        </div>}
        <details className="t07-notebook__settings" onKeyDown={(event) => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.stopPropagation();
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }} onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }}>
          <summary aria-label="环境声设置">⋯</summary>
          <div><button type="button" aria-pressed={ambience} onClick={toggleAmbience}>{ambience ? '关闭环境声' : '开启环境声'}</button>
            <p role="status">{ambienceStatus}</p></div>
        </details>
        <div className="t07-speech" role="status" aria-live="polite" aria-atomic="true">
          {speech && !finaleOpen && <p key={speech.sequence} className="t07-speech__bubble" style={{ animationDuration: `${speech.duration}ms` }}><strong>小月</strong>{speech.text}</p>}
        </div>
      </footer>

      {snapshotFlight && page === 'video' && !reducedMotion && <T07SnapshotFlight source={snapshotFlight.source} from={snapshotFlight.from}
        target={thumbTarget} onArrive={() => setSnapshotFlight(null)} />}
      {merging && matchCrops && <T07MatchReveal crops={matchCrops} target={evidenceTarget} onArrive={fileEvidence} />}
      {enlargedFrame && <div className="t07-finale__shot-backdrop" onClick={(event: MouseEvent<HTMLDivElement>) => { if (event.target === event.currentTarget) closeShot(); }}>
        <section ref={shotDialog} className="t07-finale__shot-dialog" role="dialog" aria-modal="true" aria-label="放大截图">
          <header><h2>截图原图</h2><button type="button" aria-label="关闭截图" onClick={closeShot}>关闭</button></header>
          <FrameVisual assetId={enlargedFrame.zoomImageId} sourceUrl={screenshotSources[enlargedFrame.id]}
            altText={enlargedFrame.altText} note={enlargedFrame.placeholderNote} className="t07-finale__shot-large" />
        </section>
      </div>}
      {finaleOpen && <T07FinaleCurtain lines={finale.lines} cueIndex={cueIndex} onContinue={proceedToAct3} onReview={() => {
        investigationAudio.stop();
        setAmbience(false);
        setFinaleOpen(false);
        dispatch({ type: 'show-archive' });
      }} />}
    </section>
  </InvestigationShell>;
}

/** T06 closes when the player elects to continue on the desktop. */
export function Act2T07Entry({ manager = defaultManager }: { manager?: StateManager }) {
  const state = useAppSelector(manager, selectAct2T07EntrySnapshot, equalAct2T07EntrySnapshot);
  if (state.stage !== 'qiming' || !state.complete) return null;
  return <button type="button" className="act2-t07-entry" onClick={() => manager.enterAct2FinaleInvestigation()}>{ACT2_T07_ENTRY_LABEL}</button>;
}
