import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react';
import interviewVideo from '../../assets/act2-video/qiming-interview.webm?url&no-inline';
import { assetLoader } from '../../core/assetLoader';
import type { StateManager } from '../../core/stateManager';
import { act2T07, keyFrameAt, segmentAt, visualFrameAt, type T07KeyFrame } from '../../data/act2T07Data';
import { formatMediaStamp, frameTimeWindow } from './t07ArchiveMedia';

const { video } = act2T07;
const ribbonFrames = Array.from({ length: 8 }, (_, index) => visualFrameAt((index + .5) * video.durationMs / 8)?.imageId);

export type T07Screenshot = { frame: T07KeyFrame; timeMs: number; source?: string; from: DOMRectReadOnly | undefined };

interface PlayerProps {
  manager: StateManager;
  initialTimeMs: number;
  frames: readonly T07KeyFrame[];
  capturedAt: Record<string, number>;
  screenshotSources: Record<string, string>;
  selectedId: string | undefined;
  flyingId: string | undefined;
  thumbTarget: RefObject<HTMLButtonElement | null>;
  assist: boolean;
  reducedMotion: boolean;
  onTimeChange: (timeMs: number) => void;
  onShowRoad: (onRoad: boolean) => void;
  onCapture: (screenshot: T07Screenshot) => void;
  onSelect: (frameId: string) => void;
  onCompare: (frameId: string) => void;
  onEnlarge: (frameId: string, trigger: HTMLButtonElement) => void;
}

export function T07ArchivePlayer({
  manager, initialTimeMs, frames, capturedAt, screenshotSources, selectedId, flyingId, thumbTarget, assist, reducedMotion,
  onTimeChange, onShowRoad, onCapture, onSelect, onCompare, onEnlarge,
}: PlayerProps) {
  const media = useRef<HTMLVideoElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const activeLine = useRef<HTMLButtonElement>(null);
  const lastPlayedSegment = useRef<string | undefined>(undefined);
  const playPosition = useRef<number | null>(null);
  const startingPosition = useRef(initialTimeMs);
  const playbackAttempt = useRef(0);
  const [timeMs, setTimeMs] = useState(initialTimeMs);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [flash, setFlash] = useState(0);
  const currentFrame = keyFrameAt(timeMs);
  const currentSegment = segmentAt(Math.min(timeMs, video.durationMs - 1));
  const currentFrameSaved = frames.some((frame) => frame.id === currentFrame?.id);
  const canCapture = ready && Boolean(currentFrame) && !currentFrameSaved;
  const roadOnScreen = ready && timeMs >= video.assistRange.startMs && timeMs < video.assistRange.endMs;

  const updateTime = (position: number) => {
    const bounded = Math.max(0, Math.min(video.durationMs, Math.round(position)));
    setTimeMs(bounded);
    onTimeChange(bounded);
  };

  const readClock = (element: HTMLVideoElement) => {
    const current = Math.round(element.currentTime * 1000);
    updateTime(current);
    if (element.paused || element.seeking || element.readyState < 2) return;
    const previous = playPosition.current;
    playPosition.current = current;
    if (previous === null || current <= previous || current - previous > 1000) return;
    const segment = segmentAt(previous);
    if (segment && lastPlayedSegment.current !== segment.id) {
      lastPlayedSegment.current = segment.id;
      manager.markAct2T07SegmentPlayed(segment.id);
    }
  };

  useEffect(() => {
    if (!playing) return;
    let request = 0;
    const follow = () => {
      const element = media.current;
      if (!element || element.paused) return;
      readClock(element);
      request = window.requestAnimationFrame(follow);
    };
    request = window.requestAnimationFrame(follow);
    return () => window.cancelAnimationFrame(request);
  }, [playing]);

  useEffect(() => {
    onShowRoad(roadOnScreen);
  }, [roadOnScreen, onShowRoad]);

  useEffect(() => () => { onShowRoad(false); }, [onShowRoad]);

  useEffect(() => {
    const pane = transcript.current;
    const line = activeLine.current;
    if (!pane || !line) return;
    const reveal = (behavior: ScrollBehavior) => {
      const top = line.offsetTop;
      if (top < pane.scrollTop || top + line.offsetHeight > pane.scrollTop + pane.clientHeight) {
        pane.scrollTo?.({ top: Math.max(0, top - 12), behavior });
      }
    };
    reveal(reducedMotion ? 'auto' : 'smooth');

    // The first screenshot opens the tray without advancing the video clock.
    // Follow changes in available space, but leave manual scrolling alone.
    if (typeof ResizeObserver === 'undefined') return;
    let height = pane.clientHeight;
    const observer = new ResizeObserver(() => {
      if (height === pane.clientHeight) return;
      height = pane.clientHeight;
      reveal('auto');
    });
    observer.observe(pane);
    return () => observer.disconnect();
  }, [currentSegment?.id, reducedMotion]);

  const pause = () => {
    playbackAttempt.current += 1;
    const element = media.current;
    if (element && !element.paused) element.pause();
    setPlaying(false);
    playPosition.current = null;
  };

  const seek = (position: number) => {
    const element = media.current;
    if (!element || failed) return;
    // Returning from comparison remounts the video. A scrub before loadedmetadata
    // must take precedence over the timestamp restored from the previous view.
    startingPosition.current = position;
    pause();
    if (element.readyState >= 1 && element.currentTime !== position / 1000) {
      setReady(false);
      element.currentTime = position / 1000;
    }
    updateTime(position);
  };

  const toggle = () => {
    const element = media.current;
    if (!element || failed) return;
    if (!element.paused || playing) { pause(); return; }
    if (element.ended || timeMs >= video.durationMs) {
      element.currentTime = 0;
      updateTime(0);
    }
    const attempt = ++playbackAttempt.current;
    void element.play()?.catch(() => {
      if (media.current === element && playbackAttempt.current === attempt) setFeedback('播放暂未开始，点「播放」重试。');
    });
  };

  const capture = () => {
    const element = media.current;
    if (!element || !canCapture || element.seeking || element.readyState < 2) return;
    const timestamp = Math.min(video.durationMs, Math.round(element.currentTime * 1000));
    const frame = keyFrameAt(timestamp);
    if (!frame || frames.some((saved) => saved.id === frame.id)) return;
    pause();
    let source: string | undefined;
    if (element.videoWidth && element.videoHeight) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = element.videoWidth;
        canvas.height = element.videoHeight;
        const context = canvas.getContext('2d');
        if (context) {
          context.drawImage(element, 0, 0);
          source = canvas.toDataURL('image/jpeg', .92);
        }
      } catch { /* In local file mode the corresponding authored still is the backup. */ }
    }
    setFlash((sequence) => sequence + 1);
    setFeedback(`已截取 ${formatMediaStamp(timestamp)}`);
    const rect = element.getBoundingClientRect();
    const aspect = element.videoWidth && element.videoHeight ? element.videoWidth / element.videoHeight : 4 / 3;
    const width = Math.min(rect.width, rect.height * aspect);
    const height = width / aspect;
    const from = width && height ? new DOMRect(rect.x + (rect.width - width) / 2, rect.y + (rect.height - height) / 2, width, height) : undefined;
    onCapture({ frame, timeMs: timestamp, source, from });
  };

  const handleKeys = (event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    const target = event.target as HTMLElement;
    if (target.isContentEditable) return;
    if (event.key.toLowerCase() === 's') { event.preventDefault(); capture(); }
    if (event.key === ' ' && !target.closest('button, summary, input')) { event.preventDefault(); toggle(); }
  };

  useEffect(() => {
    thumbTarget.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [selectedId, thumbTarget]);

  return <section className="t07-player" data-view-focus aria-label="采访视频工作台" onKeyDown={handleKeys} tabIndex={-1}>
    <div className="t07-player__work">
      <div className="t07-player__picture" data-flash={flash > 0 ? flash % 2 : undefined}>
        {/* 更换顶部引入的采访片后，同步 data/act2_t07.json 中的片长、截图时间窗、缩略图与逐字稿。 */}
        <video ref={media} className="t07-finale__screen" src={interviewVideo} preload="auto" playsInline
          aria-label="创始人专访视频"
          onLoadedMetadata={(event) => {
            if (startingPosition.current) event.currentTarget.currentTime = startingPosition.current / 1000;
          }}
          onLoadedData={(event) => { if (!event.currentTarget.seeking) setReady(true); }}
          onWaiting={() => setReady(false)}
          onCanPlay={(event) => { if (!event.currentTarget.seeking) setReady(true); }}
          onSeeking={() => { setReady(false); playPosition.current = null; }}
          onSeeked={(event) => { readClock(event.currentTarget); setReady(event.currentTarget.readyState >= 2); }}
          onTimeUpdate={(event) => { if (!event.currentTarget.seeking) readClock(event.currentTarget); }}
          onPlay={() => { setPlaying(true); setFeedback(''); }}
          onPause={() => { setPlaying(false); playPosition.current = null; }}
          onEnded={() => { setPlaying(false); updateTime(video.durationMs); }}
          onError={() => { setFailed(true); setReady(false); setPlaying(false); setFeedback('采访视频暂时无法载入。'); }} />
        {flash > 0 && !reducedMotion && <span key={flash} className="t07-player__flash" aria-hidden="true" />}
      </div>
      <div className="t07-player__transport">
        <button type="button" className="t07-finale__play" onClick={toggle} disabled={failed}>
          {playing ? '暂停' : timeMs >= video.durationMs ? '重播' : '播放'}
        </button>
        <span className="t07-finale__clock">{formatMediaStamp(timeMs)} / {formatMediaStamp(video.durationMs)}</span>
        <button type="button" className="t07-finale__capture t07-primary" onClick={capture} aria-keyshortcuts="S" disabled={!canCapture}>
          {currentFrameSaved ? '已截取此画面' : <>截取画面 <kbd>S</kbd></>}
        </button>
      </div>
      <div className="t07-player__timeline" style={{ '--t07-playhead': `${timeMs / video.durationMs * 100}%` } as CSSProperties}>
        <div className="t07-player__ribbon" aria-hidden="true">{ribbonFrames.map((id, index) => {
          const url = id && assetLoader.get(id)?.src;
          return <span key={index}>{url && <img src={url} alt="" />}</span>;
        })}</div>
        {assist && <span className="t07-player__assist" title="可以先回看这段山路" style={{
          left: `${video.assistRange.startMs / video.durationMs * 100}%`,
          width: `${(video.assistRange.endMs - video.assistRange.startMs) / video.durationMs * 100}%`,
        }} />}
        <span className="t07-player__playhead" aria-hidden="true" />
        {Object.entries(capturedAt).map(([id, timestamp]) => <span key={id} className="t07-player__capture-tick" aria-hidden="true"
          style={{ left: `${timestamp / video.durationMs * 100}%` }} />)}
        <input className="t07-finale__seek" type="range" min={0} max={video.durationMs} step={100} value={timeMs}
          aria-label="播放进度" aria-valuetext={formatMediaStamp(timeMs)} aria-describedby={assist ? 't07-scrub-assist' : undefined}
          onChange={(event) => seek(Number(event.target.value))} disabled={failed} />
      </div>
      {assist && <span className="sr-only" id="t07-scrub-assist">可先回看 {formatMediaStamp(video.assistRange.startMs)} 到 {formatMediaStamp(video.assistRange.endMs)} 的山路段。</span>}
      <section className="t07-player__tray" aria-label="已截取的画面">
        {frames.length === 0 && <p>截图会保存在这里。</p>}
        {frames.map((frame) => {
          const selected = frame.id === selectedId;
          const source = screenshotSources[frame.id] ?? assetLoader.get(frame.imageId)?.src;
          const stamp = capturedAt[frame.id] === undefined ? frameTimeWindow(frame) : formatMediaStamp(capturedAt[frame.id]);
          return <div className="t07-finale__filmstrip-item" key={frame.id} data-arriving={frame.id === flyingId}>
            <button type="button" className="t07-finale__filmstrip-select" ref={selected ? thumbTarget : undefined}
              onClick={() => onSelect(frame.id)} aria-pressed={selected} aria-label={`选择截图 ${stamp}`}>
              {source && <img src={source} alt="" />}<time>{stamp}</time>
            </button>
            {selected && <div className="t07-finale__filmstrip-actions">
              <button type="button" className={canCapture ? 't07-link' : 't07-primary'}
                data-action-id="A2_T07_COMPARE_CAPTURE" onClick={() => onCompare(frame.id)}>并排核对</button>
              <button type="button" className="t07-finale__screenshot-zoom" aria-label="放大截图" onClick={(event) => onEnlarge(frame.id, event.currentTarget)}>放大</button>
            </div>}
          </div>;
        })}
      </section>
      <p className={failed ? 't07-player__error' : 'sr-only'} role="status">{feedback}</p>
      {failed && <button type="button" className="t07-primary" onClick={event => {
        event.currentTarget.closest<HTMLElement>('.t07-player')?.focus({ preventScroll: true });
        setFeedback('');
        setFailed(false);
        startingPosition.current = timeMs;
        media.current?.load();
      }}>重试载入视频</button>}
    </div>

    <aside className="t07-player__transcript" aria-label="采访逐字稿">
      <h3>逐字稿{!failed && <small className="t07-player__jump-hint">点击台词定位画面</small>}</h3>
      <div ref={transcript} className="t07-player__lines">
        {video.segments.map((segment) => <button type="button" key={segment.id} disabled={failed} ref={segment.id === currentSegment?.id ? activeLine : undefined}
          aria-current={segment.id === currentSegment?.id ? 'true' : undefined} onClick={() => seek(segment.startMs)}>
          <time>{formatMediaStamp(segment.startMs)}</time><span>{segment.line}</span>
        </button>)}
      </div>
    </aside>
  </section>;
}
