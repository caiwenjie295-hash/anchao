import { playSiteCue } from '../../../media/siteSound';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { StateManager } from '../../../core/stateManager';
import type { Act3Lens, Act3ActiveStage } from '../../../core/types';
import { assetLoader } from '../../../core/assetLoader';
import { act3LensById, act3RequiredClueIds } from '../../../data/act3Data';
import { fullScenePhoto } from '../../../design/photoInteractions/wideScenePhoto';
import { WalkEvidence } from './evidence';
import type { WalkLocation, WalkSpot } from './contract';
import { locations } from './locations';
import { clueAt, lensId, nextStep, prerequisite, terrain } from './itinerary';
import { reachableWalkLenses } from '../../../story/investigation/act3RoutePolicy';
import classroom from '../../../assets/act3Walk/classroom.png?url&no-inline';
import { nearest, rooms, spots, type Visit } from './rooms';
import { floors, type Room } from './floor';
import { useMovement } from './useMovement';
import { Walker, warmWalkers } from './Walker';
import './walk.css';

interface Props {
  manager: StateManager;
  room: Room;
  stage: Act3ActiveStage;
  location?: WalkLocation;
  found: string[];
  onExit?: () => void;
  fallback: () => void;
}

function classroomHint(missing: string[]) {
  if (!missing.length) return '往镜头方向走，回到长走廊。';
  if (missing.length === 2) return '走近讲台，看看黑板和墙上留下了什么。';
  return missing[0].endsWith('BLACKBOARD') ? '讲台左边，黑板上有一道划痕。' : '往讲台右边走，抬头看看喇叭。';
}

export function WalkScene({ manager, room, stage, location, found, onExit, fallback }: Props) {
  const [detail, setDetail] = useState<Act3Lens | 'notes'>();
  const [low, setLow] = useState(false);
  const [notice, setNotice] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const returning = stage === 'T07';
  const [hotspot, setHotspot] = useState(0);
  const [guide, setGuide] = useState(false);
  const [ratio, setRatio] = useState(4 / 3);
  const config = location ?? rooms[room];
  const floor = useMemo(() => location ? terrain(location) : floors[room], [room, location]);
  const id = location?.id ?? room;
  const car = location?.car;
  const still = location?.still;
  const fixed = !!(car || still);
  const [backgroundReady, setBackgroundReady] = useState(false);
  const [actorsReady, setActorsReady] = useState(false);
  const ready = backgroundReady && (fixed || actorsReady);
  useEffect(() => {
    if (still) return;
    let active = true;
    // Preload during the ride without making the prologue depend on sprites.
    // A failed prefetch can be retried on arrival at the first walking room.
    warmWalkers().then(() => {
      if (active && !fixed) setActorsReady(true);
    }, () => {
      if (active && !fixed) fallback();
    });
    return () => { active = false; };
  }, [fixed, still]);
  const reachable = useMemo(() => reachableWalkLenses(stage, found), [stage, found]);
  const memory = returning && room === 'corner';
  const photo = location
    ? (config.photo.startsWith('IMG_') ? assetLoader.get(config.photo)?.src : config.photo)
    : room === 'classroom' ? classroom : fullScenePhoto(config.photo);
  useEffect(() => {
    if (!photo) fallback();
    else if (!document.querySelector('[aria-modal=true]')) root.current?.focus({ preventScroll: true });
  }, [photo]);
  useEffect(() => {
    if (!ready || !location) return;
    // Warm only the adjacent room backgrounds, never unseen evidence photos.
    for (const neighbor of locations) {
      if (neighbor.stage !== stage || !location.spots.some(s => s.action === neighbor.id)) continue;
      const src = neighbor.photo.startsWith('IMG_') ? assetLoader.get(neighbor.photo)?.src : neighbor.photo;
      if (src) {
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = src;
      }
    }
  }, [ready, location, stage]);
  const missing = act3RequiredClueIds(stage).filter(id => !found.includes(id));
  const next = missing[0];
  const seeking = memory && next === 'CLUE_A3_T07_BACK_GAP';
  const { hero, friend, target, navigate, stopWalking } = useMovement(config, floor, !!detail || fixed || !ready, memory, () => {
    setLow(false);
    setNotice('');
  });
  const foot = Math.floor(hero.phase / 2);
  useEffect(() => {
    if (hero.moving && !detail && !low) playSiteCue(foot ? 'right' : 'left');
  }, [foot, hero.moving, detail, low]);
  const choices: WalkSpot[] = location?.spots ?? spots(room, stage as Visit, found, low);
  const seen = (s: WalkSpot) => found.includes(clueAt(stage, s) ?? '');
  const available = (choice: WalkSpot) => prerequisite(stage, choice, found) === undefined;
  const spot = fixed
    ? choices.find(s => typeof s.action === 'number' && !seen(s) && available(s))
      ?? choices.filter(s => typeof s.action === 'string' && available(s)).at(-1)
    : nearest(hero, choices);
  const routeHint = useMemo(() => location ? nextStep(location, next, found) : undefined, [location, next, found]);
  const expected = returning ? room === 'hall' ? 'corner' : room === 'classroom' ? 'hall'
    : !next ? 'exit' : seeking ? low ? 5 : 'low' : next.endsWith('MEMORY') ? 4 : next.endsWith('PICKUP') ? 6 : 7
    : room === 'hall' ? next ? 'classroom' : 'corner' : room === 'corner' ? next ? 'hall' : 'exit'
    : next ? next.endsWith('BLACKBOARD') ? 3 : 5 : 'hall';
  const goal = routeHint ?? choices.find(s => s.action === expected);
  const showGoal = !fixed && (guide || elapsed >= 22) && goal;
  const blocked = spot && prerequisite(stage, spot, found) !== undefined;
  const nearby = seeking && (spot?.action === 'low' || spot?.action === 5);
  const crouch = () => { stopWalking(); setLow(v => !v); setNotice(''); };
  const clue = detail && detail !== 'notes' ? detail.hotspots[hotspot] : undefined;
  const hint = location ? location.hint : seeking && !low && elapsed >= 28 ? '靠近消防栓，按 C 蹲下。'
    : seeking && !low && elapsed >= 14 ? '小月　「再低一点试试。」'
    : memory && next?.endsWith('MEMORY') ? '小月停下了脚步，望着窗下。'
    : memory && !next ? '天快黑了，沿左侧过道离开。'
    : memory && next?.endsWith('NOTEBOOK_PICKUP') ? '靠近消防栓，取出胶带后的包裹。'
    : memory && next?.endsWith('FIRST_PAGE') ? '和小月一起看看笔记的扉页。'
    : returning && room === 'classroom' ? '沿过道往回走，回到走廊。'
    : returning && !memory ? '沿走廊往回走，去看一眼拐角。'
    : room === 'hall' ? '左手边是教室，走廊尽头通向拐角。'
    : room === 'classroom' ? classroomHint(missing)
    : memory ? '窗下有一只旧消防栓。' : '右侧过道通向禁闭区。';

  useEffect(() => { setElapsed(0); setGuide(false); }, [next, found]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!ready || detail || fixed || low || elapsed >= 28) return;
    const id = window.setInterval(() => {
      if (!document.hidden && !document.querySelector('[aria-modal=true]')) setElapsed(t => t + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [ready, detail, fixed, low, elapsed >= 28]);

  function observe(number: number, index = 0) {
    const lens = act3LensById(stage, lensId(stage, number));
    if (!lens || !manager.focusWalkLens(lens.id)) {
      setGuide(true);
      setNotice('先回头看看，还有一处没弄清。');
      return;
    }
    stopWalking();
    playSiteCue((returning && (number === 7 || number === 6)) ||
      ((stage === 'T04' || stage === 'T05') && number === 5) ? 'paper' : 'clue');
    setHotspot(index);
    setDetail(lens);
    const selected = lens.hotspots[index];
    if (selected && selected.clueId !== 'CLUE_A3_T07_XIAOYUE_MEMORY') manager.inspectAct3Clue(selected.clueId);
  }

  function activate(choice = spot) {
    if (!ready || detail || !choice || document.querySelector('[aria-modal=true]')) return;
    stopWalking();
    const action = choice.action;
    if (prerequisite(stage, choice, found) !== undefined) {
      setGuide(true);
      return setNotice(choice.hint ?? '小月　「好像还漏了什么。」');
    }
    if (choice.low && !low) {
      return setNotice('视线被挡住了。按 C 蹲下，再按 E 查看。');
    }
    if (typeof action === 'number') return observe(action, choice.hotspot);
    if (action === 'low') {
      setElapsed(t => Math.max(t, 14));
      return setNotice('站着看，锈迹遮住了箱子背面。');
    }
    if (action !== 'exit') {
      if (location) {
        const target = locations.find(place => place.stage === stage && place.id === action);
        const anchor = target?.spots.find(s => typeof s.action === 'number' &&
          s.action > 0 && reachable.has(lensId(stage, s.action)) && prerequisite(stage, s, found) === undefined);
        if (!anchor || typeof anchor.action !== 'number' || !manager.focusWalkLens(lensId(stage, anchor.action))) {
          setGuide(true);
          return setNotice(choice.hint ?? '还有一处没看清，先回头找找。');
        }
        if (stage !== 'T00') playSiteCue('door');
      } else if ((action === 'classroom' || action === 'corner' || action === 'hall') &&
          manager.travelAct3(action) && (room === 'classroom' || action === 'classroom')) playSiteCue('door');
      return;
    }
    if (missing.length) {
      setGuide(true);
      return setNotice(stage === 'T02' ? '小月　「教室里好像还有什么没看清。」' : '小月　「等等，再回去看一眼。」');
    }
    if (returning) {
      if (manager.focusWalkLens('LENS_A3_T07_008')) manager.leaveAct3Stage();
    } else {
      manager.confirmAct3Stage();
      manager.advanceAct3Stage();
    }
  }

  useEffect(() => {
    if (detail) return;
    function press(e: KeyboardEvent) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('[aria-modal=true]')) return;
      if (e.code === 'KeyE') activate();
      if (e.code === 'KeyC' && (nearby || spot?.low)) crouch();
      if (e.code === 'KeyH' && !fixed) setGuide(v => !v);
    }
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });

  const hasBook = memory && next === 'CLUE_A3_T07_FIRST_PAGE';
  const directHint = nearby && !low && elapsed >= 28;
  const count = found.length;
  const width = Math.min(100, 100 * ratio * 9 / 16);
  const height = Math.min(100, 100 * 16 / 9 / ratio);
  const prompt = blocked ? '查看附近' : spot?.label;
  const marker = showGoal || spot;
  const beam: CSSProperties & Record<'--beam-x' | '--beam-y', string> = {
    '--beam-x': (friend.x + hero.x) / 20 + '%',
    '--beam-y': Math.max(22, (friend.y + hero.y) / 20 - 26) + '%',
  };
  const stillHint = still && spot && typeof spot.action === 'string'
    ? id === 'temple' ? '庙外传来溪水声。' : '可以沿工作台返回厨房。'
    : still && spot?.action === 7 ? '沿着木架往下看。' : undefined;
  const place = stage === 'T00' ? '再次进山' : returning ? '旧址返程' : '启明旧址';
  return <section className="walk" data-room={id} data-walk-room={id} data-act3-stage={stage} aria-label="启明旧址调查">
    <div className="walk-frame" ref={root} tabIndex={-1} inert={!!detail}>
      {location && <div className="walk-ambient" style={{ backgroundImage: 'url("' + photo + '")' }} />}
      <div className="walk-world" data-car={!!car} data-still={!!still} aria-busy={!ready} style={{
        ...beam,
        ...(location ? { width: width + '%', height: height + '%', left: (100 - width) / 2 + '%', top: (100 - height) / 2 + '%' } : {}),
        transform: fixed ? 'none' : 'translate(' + (500 - hero.x) / 260 + '%, ' + (760 - hero.y) / 230 + '%) scale(1.05)' }}
        onClick={e => {
          if (fixed || !ready) return;
          const box = e.currentTarget.getBoundingClientRect();
          navigate({ x: (e.clientX - box.left) * 1000 / box.width, y: (e.clientY - box.top) * 1000 / box.height });
          root.current?.focus();
        }}>
        <img className="walk-back" src={photo} draggable={false} alt={config.name} onError={fallback}
          onLoad={e => {
            setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight);
            setBackgroundReady(true);
          }}/>
        {ready && !fixed && <>
          <Walker actor={hero} floor={floor} room={id} low={low}/>
          <Walker actor={friend} floor={floor} room={id} companion low={seeking || clue?.clueId === 'CLUE_A3_T07_XIAOYUE_MEMORY'}/>
          {(location ? location.foreground ?? [] : ['']).map((mask, i) =>
            <img className="walk-front" key={i} style={{ clipPath: mask || undefined,
              transform: 'translateX(' + (500 - hero.x) / 1550 + '%)' }} src={photo} alt="" draggable={false}/>)}
          {marker && <i className="walk-signal" aria-hidden="true" data-guide={!!showGoal}
            style={{ left: marker.x / 10 + '%', top: marker.y / 10 + '%' }}/>}
          {target && <i className="walk-destination" style={{ left: target.x / 10 + '%', top: target.y / 10 + '%' }}/>}
        </>}
      </div>
      <header><div><small>第三幕　／　{place}</small><h1>{config.name}</h1></div>
        {hasBook && <button onClick={() => observe(7)}>翻看扉页</button>}
        <button onClick={() => { stopWalking(); playSiteCue('paper'); setDetail('notes'); }}>现场记录　{count}</button>
        <button onClick={onExit}>返回桌面</button></header>
      {ready && (fixed ? <div className={still ? 'walk-still' : 'walk-ride'}>
        {choices.filter(available).map(choice =>
          <button key={choice.action} className={spot === choice ? 'walk-prompt' : undefined}
            data-kind={typeof choice.action === 'number' ? 'inspect' : 'leave'}
            data-walk-action={choice.action} data-hotspot={choice.hotspot ?? 0} onClick={() => activate(choice)}>
            {spot === choice && <kbd>E　</kbd>}{choice.label}{seen(choice) && '　✓'}</button>)}
      </div>
      : spot && <div className="walk-actions">
        {(directHint || (spot.low && !low)) && <button onClick={crouch}><kbd>C</kbd>蹲下</button>}
        <button className="walk-prompt" onClick={() => activate()} data-walk-action={spot.action} data-hotspot={spot.hotspot ?? 0}>
          <kbd>E</kbd>{prompt}{seen(spot) && '　✓'}</button>
      </div>)}
      <footer>
        <span role="status">{notice || stillHint || (guide && goal && !seeking ? '沿光圈走近，' + goal.label + '。' : hint)}</span>
        {ready && !fixed && <><small>方向键 / WASD 或点击地面　·　E 调查</small>
          <button aria-pressed={guide} onClick={() => setGuide(v => !v)}>H　{guide ? '收起指引' : '找路'}</button></>}
      </footer>
    </div>
    {detail && <WalkEvidence stage={stage} detail={detail} found={found} hotspot={hotspot}
      onObserve={observe} fallbackFocus={() => root.current} onClose={() => {
        if (clue?.clueId === 'CLUE_A3_T07_XIAOYUE_MEMORY') manager.inspectAct3Clue(clue.clueId);
        setNotice('');
        setDetail(undefined);
      }}/>}
  </section>;
}
