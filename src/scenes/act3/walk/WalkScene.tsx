import { playSiteCue } from '../../../media/siteSound';
import { useEffect, useRef, useState } from 'react';
import type { StateManager } from '../../../core/stateManager';
import type { Act3Lens } from '../../../core/types';
import { assetLoader } from '../../../core/assetLoader';
import { act3LensById, act3RequiredClueIds, act3StageDoc, act3DetailImageIdForClue } from '../../../data/act3Data';
import { fullScenePhoto } from '../../../design/photoInteractions/wideScenePhoto';
import { InvestigationDetail } from '../../../components/investigation/InvestigationDetail';
import classroom from '../../../assets/act3Walk/classroom.png?url&no-inline';
import { nearest, rooms, spots, type Visit } from './rooms';
import type { Room } from './floor';
import { useMovement } from './useMovement';
import { Walker } from './Walker';
import './walk.css';

interface Props {
  manager: StateManager;
  room: Room;
  stage: Visit;
  found: string[];
  onExit?: () => void;
  fallback: () => void;
}

function classroomHint(missing: string[]) {
  if (!missing.length) return '往镜头方向走，回到长走廊。';
  if (missing.length === 2) return '走近讲台，看看黑板和墙上留下了什么。';
  return missing[0].endsWith('BLACKBOARD') ? '讲台左边，黑板上有一道划痕。' : '往讲台右边走，抬头看看喇叭。';
}

export function WalkScene({ manager, room, stage, found, onExit, fallback }: Props) {
  const [detail, setDetail] = useState<Act3Lens | 'notes'>();
  const [low, setLow] = useState(false);
  const [notice, setNotice] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const returning = stage === 'T07';
  const config = rooms[room];
  const memory = returning && room === 'corner';
  const photo = room === 'classroom' ? classroom : fullScenePhoto(config.photo);
  const missing = act3RequiredClueIds(stage).filter(id => !found.includes(id));
  const next = missing[0];
  const seeking = memory && next === 'CLUE_A3_T07_BACK_GAP';
  const { hero, friend, target, navigate, stopWalking } = useMovement(room, !!detail, memory, () => {
    setLow(false);
    setNotice('');
  });
  const foot = Math.floor(hero.phase / 2);
  useEffect(() => {
    if (hero.moving && !detail && !low) playSiteCue(foot ? 'right' : 'left');
  }, [foot, hero.moving, detail, low]);
  const spot = nearest(hero, spots(room, stage, found, low));
  const nearby = seeking && (spot?.action === 'low' || spot?.action === 5);
  const crouch = () => { stopWalking(); setLow(v => !v); setNotice(''); };
  const clue = detail && detail !== 'notes' ? detail.hotspots[0] : undefined;
  const hint = seeking && !low && elapsed >= 28 ? '靠近消防栓，按 C 蹲下。'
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

  useEffect(() => { setElapsed(0); }, [next]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (detail || !seeking || low) return;
    const id = window.setInterval(() => {
      if (!document.hidden && !document.querySelector('[aria-modal=true]')) setElapsed(t => t + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [detail, seeking, low]);

  function observe(number: number) {
    const lens = act3LensById(stage, 'LENS_A3_' + stage + '_00' + number);
    if (!lens || !manager.focusWalkLens(lens.id)) return;
    playSiteCue(number === 7 || number === 6 && returning ? 'paper' : 'clue');
    setDetail(lens);
    if (lens.hotspots[0].clueId !== 'CLUE_A3_T07_XIAOYUE_MEMORY') manager.inspectAct3Clue(lens.hotspots[0].clueId);
  }

  function activate() {
    if (detail || !spot) return;
    const action = spot.action;
    if (typeof action === 'number') return observe(action);
    if (action === 'low') {
      setElapsed(t => Math.max(t, 14));
      return setNotice('站着看，锈迹遮住了箱子背面。');
    }
    if (action !== 'exit') {
      if (manager.travelAct3(action) && (room === 'classroom' || action === 'classroom')) playSiteCue('door');
      return;
    }
    if (missing.length) return setNotice('小月　「教室里好像还有什么没看清。」');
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
      if (e.code === 'KeyC' && nearby) crouch();
    }
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });

  const lens = detail && detail !== 'notes' ? detail : null;
  const evidence = clue && act3DetailImageIdForClue(clue.clueId);
  const board = lens?.id === 'LENS_A3_T02_003';
  const src = board ? fullScenePhoto('IMG_A3_T02_003') : lens && assetLoader.get(evidence || lens.assetId)?.src;
  const hasBook = memory && next === 'CLUE_A3_T07_FIRST_PAGE';
  const directHint = nearby && !low && elapsed >= 28;
  const records = act3StageDoc(stage).lenses.filter(item => found.includes(item.hotspots[0]?.clueId));
  return <section className="walk" data-room={room} data-act3-stage={stage} aria-label="启明旧址调查">
    <div className="walk-frame" ref={root} tabIndex={-1} inert={!!detail}>
      <div className="walk-world" style={{ transform: 'translate(' + (500 - hero.x) / 260 + '%, ' + (760 - hero.y) / 210 + '%) scale(1.045)' }}
        onClick={e => {
          const box = e.currentTarget.getBoundingClientRect();
          navigate({ x: (e.clientX - box.left) * 1000 / box.width, y: (e.clientY - box.top) * 1000 / box.height });
          root.current?.focus();
        }}>
        <img className="walk-back" src={photo} draggable={false} alt={config.name} onError={fallback}/>
        <Walker actor={hero} room={room} low={low}/>
        <Walker actor={friend} room={room} companion low={seeking || clue?.clueId === 'CLUE_A3_T07_XIAOYUE_MEMORY'}/>
        <img className="walk-front" style={{ transform: 'translateX(' + (500 - hero.x) / 1550 + '%)' }} src={photo} alt="" draggable={false}/>
        {spot && <i className="walk-signal" aria-hidden="true" style={{ left: spot.x / 10 + '%', top: spot.y / 10 + '%' }}/>}
        {target && <i className="walk-destination" style={{ left: target.x / 10 + '%', top: target.y / 10 + '%' }}/>}
      </div>
      <header><div><small>第三幕　／　启明旧址　·　{returning ? '返程' : '初访'}</small><h1>{config.name}</h1></div>
        {hasBook && <button onClick={() => observe(7)}>翻看扉页</button>}
        <button onClick={() => { playSiteCue('paper'); setDetail('notes'); }}>现场记录　{records.length}</button>
        <button onClick={onExit}>返回桌面</button></header>
      <footer>
        <span role="status">{notice || hint}</span>
        {spot && <div className="walk-actions">
          {directHint && <button onClick={crouch}><kbd>C</kbd>蹲下</button>}
          <button className="walk-prompt" onClick={activate}><kbd>E</kbd>{spot.label}</button>
        </div>}
        <small>WASD 或方向键移动　·　点击地面行走　·　靠近后按 E 调查</small>
      </footer>
    </div>
    {detail && <InvestigationDetail title={lens?.title ?? '现场记录'} fallbackFocus={() => root.current} onClose={() => {
      if (clue?.clueId === 'CLUE_A3_T07_XIAOYUE_MEMORY') manager.inspectAct3Clue(clue.clueId);
      setNotice('');
      setDetail(undefined);
    }}>
      {detail === 'notes' ? <div className="walk-notes">
        {!records.length && <p>还没有记录。走近现场的物件，按 E 查看。</p>}
        {records.map(item => <article key={item.id}><strong>{item.title}</strong><p>{item.hotspots[0].observation}</p></article>)}
      </div> : <div className="walk-evidence">
        {src && <div className={board ? 'walk-board' : undefined}><img src={src} alt={detail.title}/></div>}
        <p>{clue?.observation}</p>
        {clue?.clueId === 'CLUE_A3_T07_XIAOYUE_MEMORY' && <p>她蹲下身，轻轻拉了拉鞋带。</p>}
        {board && <button onClick={() => observe(4)}>仔细看划痕</button>}
      </div>}
    </InvestigationDetail>}
  </section>;
}
