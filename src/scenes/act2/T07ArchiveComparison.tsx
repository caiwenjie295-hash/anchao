import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PhotoViewport } from '../../components/PhotoViewport';
import { assetLoader } from '../../core/assetLoader';
import { act2T07, type T07KeyFrame, type T07MatchArea } from '../../data/act2T07Data';
import { T07MatchLine, type EvidenceCrop, type PhotoPoint } from './T07ArchiveMotion';
import { createT07MediaResource } from './t07MediaState';
import { FrameVisual, formatMediaStamp, frameTimeWindow, t07ExteriorPhoto } from './t07ArchiveMedia';

const { comparison } = act2T07;
const sides = ['video', 'exterior'] as const;
type Side = typeof sides[number];
type Points = Partial<Record<Side, PhotoPoint>>;
type Miss = { side: Side; point: PhotoPoint; sequence: number };
const gridSize = 4;

function KeyboardGrid({ title, area, onMark }: {
  title: string;
  area: T07MatchArea;
  onMark: (point: PhotoPoint) => void;
}) {
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const row = Math.floor(index / gridSize);
    const column = index % gridSize;
    let next = index;
    if (event.key === 'ArrowUp' && row > 0) next -= gridSize;
    if (event.key === 'ArrowDown' && row < gridSize - 1) next += gridSize;
    if (event.key === 'ArrowLeft' && column > 0) next -= 1;
    if (event.key === 'ArrowRight' && column < gridSize - 1) next += 1;
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    event.stopPropagation();
    setActive(next);
    buttons.current[next]?.focus();
  };
  return <div className="t07-compare__keyboard-grid" role="group" aria-label={`${title}，用方向键移动格子，按回车标记`}>
    {Array.from({ length: gridSize ** 2 }, (_, index) => {
      const row = Math.floor(index / gridSize);
      const column = index % gridSize;
      return <button key={index} ref={(element) => { buttons.current[index] = element; }} type="button"
        aria-label={`第 ${row + 1} 行，第 ${column + 1} 列`}
        tabIndex={active === index ? 0 : -1} onFocus={() => setActive(index)}
        onKeyDown={(event) => move(event, index)}
        onClick={() => {
          const containsMatch = Math.floor(area.x * gridSize) === column && Math.floor(area.y * gridSize) === row;
          onMark(containsMatch ? area : { x: (column + .5) / gridSize, y: (row + .5) / gridSize });
        }} />;
    })}
  </div>;
}

export function T07ArchiveComparison({ frame, timestamp, screenshot, matched, merging, onBack, onAssist, onMatch }: {
  frame: T07KeyFrame;
  timestamp?: number;
  screenshot?: string;
  matched: boolean;
  merging: boolean;
  onBack: () => void;
  onAssist: () => void;
  onMatch: (crops: readonly [EvidenceCrop, EvidenceCrop]) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const textTrigger = useRef<HTMLButtonElement>(null);
  const [marks, setMarks] = useState<Points>({});
  const [miss, setMiss] = useState<Miss | null>(null);
  const [misses, setMisses] = useState(0);
  const [textOpen, setTextOpen] = useState(false);
  const [incorrectText, setIncorrectText] = useState(false);
  const [retries, setRetries] = useState<Record<Side, number>>({ video: 0, exterior: 0 });
  const [loaded, setLoaded] = useState<Partial<Record<Side, string>>>({});
  const sources = { video: screenshot ?? assetLoader.get(frame.imageId)?.src, exterior: t07ExteriorPhoto };
  const resources = {
    video: createT07MediaResource(`compare:${frame.id}`, sources.video, retries.video),
    exterior: createT07MediaResource(`compare:${comparison.exteriorImageId}`, sources.exterior, retries.exterior),
  };
  const ready = loaded.video === resources.video.resourceKey && loaded.exterior === resources.exterior.resourceKey;
  const active = frame.supportsExteriorMatch && ready && !matched && !merging;
  const locked = !frame.supportsExteriorMatch;
  const stamp = timestamp === undefined ? frameTimeWindow(frame) : formatMediaStamp(timestamp);
  const status = locked ? '这张截图里找不到可以对应的结构。'
    : matched ? '两处对上了。'
      : !ready ? '正在载入两张原图。'
        : miss || incorrectText ? '这里不太一样。再看看形状和材质。'
          : marks.video || marks.exterior ? '在另一张图里，找到对应的位置。'
            : '在两张图里，分别点出能互相对上的结构。';

  useEffect(() => {
    if (!miss) return;
    const timer = window.setTimeout(() => setMiss(null), 1020);
    return () => window.clearTimeout(timer);
  }, [miss]);

  useEffect(() => {
    if (textOpen && ready) panel.current?.querySelector<HTMLButtonElement>('[data-feature]')?.focus();
  }, [textOpen, ready]);

  const finish = (positions: Record<Side, PhotoPoint>) => {
    const crops = sides.map((side) => {
      const plane = panel.current?.querySelector(`[data-side="${side}"] .photo-viewport__plane`);
      const ratio = plane?.getBoundingClientRect();
      return {
        source: sources[side] ?? '',
        point: comparison.matchAreas[side],
        aspectRatio: ratio?.height ? ratio.width / ratio.height : 4 / 3,
        magnification: comparison.matchAreas[side].magnification,
      };
    });
    setMarks(positions);
    setTextOpen(false);
    setIncorrectText(false);
    onMatch([crops[0], crops[1]]);
  };

  const mark = (side: Side, point: PhotoPoint, keyboard = false) => {
    if (!active || marks[side]) return;
    const area = comparison.matchAreas[side];
    const distance = Math.hypot((point.x - area.x) / area.radiusX, (point.y - area.y) / area.radiusY);
    if (distance > 1) {
      const sequence = misses + 1;
      setMiss({ side, point, sequence });
      setMisses(sequence);
      if (sequence === 3) onAssist();
      return;
    }
    setMiss(null);
    setIncorrectText(false);
    const positions = { ...marks, [side]: point };
    if (positions.video && positions.exterior) finish({ video: positions.video, exterior: positions.exterior });
    else {
      setMarks(positions);
      if (keyboard) window.requestAnimationFrame(() => {
        const other = side === 'video' ? 'exterior' : 'video';
        panel.current?.querySelector<HTMLElement>(`[data-side="${other}"] .t07-compare__keyboard-grid button[tabindex="0"]`)?.focus();
      });
    }
  };

  return <section className="t07-compare" aria-label="外景对照" tabIndex={-1}
    onKeyDown={(event) => {
      if (textOpen && event.key === 'Escape') {
        event.stopPropagation();
        setTextOpen(false);
        textTrigger.current?.focus();
      }
    }}>
    <header className="t07-desk__bar">
      <button type="button" data-view-focus className="t07-compare__back" onClick={onBack} disabled={merging}>← 返回视频</button>
      <h2>外景对照</h2><time>{stamp}</time>
      {!locked && !matched && <button type="button" ref={textTrigger} className="t07-compare__text-button" aria-expanded={textOpen}
        aria-controls="t07-text-match" onClick={() => setTextOpen((open) => !open)}>文字核对</button>}
    </header>
    <div ref={panel} className="t07-finale__compare-grid" data-marking={active}>
      {sides.map((side) => {
        const isVideo = side === 'video';
        const title = isVideo ? '采访截图' : '第一次徒步拍下的照片';
        const area = comparison.matchAreas[side];
        const marker = marks[side] ?? (matched ? area : undefined);
        const otherSide = isVideo ? 'exterior' : 'video';
        const isNext = active && Boolean(marks[otherSide] && !marker);
        const resource = resources[side];
        const imageId = isVideo ? frame.imageId : comparison.exteriorImageId;
        const altText = isVideo ? frame.altText : comparison.exteriorAltText;
        return <figure key={side} className="t07-finale__compare-side" data-side={side} data-next={isNext}>
          <figcaption>{title}</figcaption>
          {locked ? <FrameVisual assetId={imageId} sourceUrl={sources[side]} altText={altText}
            note={isVideo ? frame.placeholderNote : comparison.exteriorNote} allowRetry={false} />
            : <PhotoViewport key={resource.resourceKey} sceneKey={resource.resourceKey}
              imageUrl={resource.requestSource || undefined} imageAlt={altText} hotspots={[]} routes={[]}
              onImageTap={active ? (point) => mark(side, point) : undefined}
              onImageAvailabilityChange={(available) => setLoaded((current) => {
                const currentResource = available ? resource.resourceKey : undefined;
                return current[side] === currentResource ? current : { ...current, [side]: currentResource };
              })}
              onImageRetry={() => setRetries((current) => ({ ...current, [side]: current[side] + 1 }))}
              imageOverlay={<>
                {active && !marker && <KeyboardGrid title={title} area={area} onMark={(point) => mark(side, point, true)} />}
                {marker && <span data-match-point className="t07-pin" aria-hidden="true" style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%` }} />}
                {miss?.side === side && <span key={miss.sequence} className="t07-pin t07-pin--miss" aria-hidden="true"
                  style={{ left: `${miss.point.x * 100}%`, top: `${miss.point.y * 100}%` }} />}
              </>} />}
        </figure>;
      })}
      {matched && ready && <T07MatchLine panel={panel} />}
      {textOpen && !matched && <fieldset id="t07-text-match" className="t07-finale__feature-choice" disabled={!ready}>
        <legend>两张图里相同的结构是</legend>
        {comparison.featureOptions.map((feature) => <button key={feature.id} type="button" data-feature={feature.id} onClick={() => {
          if (feature.id === comparison.matchFeatureId) finish({ video: comparison.matchAreas.video, exterior: comparison.matchAreas.exterior });
          else setIncorrectText(true);
        }}>{feature.label}</button>)}
      </fieldset>}
    </div>
    <p className="t07-compare__status" role="status">{status}</p>
  </section>;
}
