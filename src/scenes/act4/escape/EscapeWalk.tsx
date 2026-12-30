import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { assetLoader } from '../../../core/assetLoader';
import { playSiteCue } from '../../../media/siteSound';
import { Walker } from '../../act3/walk/Walker';
import { nearGoal, paths, type Mode } from './path';
import { useEscapeSteps } from './useEscapeSteps';
import './escape.css';

type Props = { mode: Mode; onComplete: () => void };
const wrapping = ['装进塑料袋', '缠上透明胶', '塞进消防箱后'];

export function EscapeWalk({ mode, onComplete }: Props) {
  const [open, setOpen] = useState(false);
  const note = mode === 'note';
  function enter() {
    if (!document.documentElement.clientWidth || typeof HTMLDialogElement === 'undefined' || typeof HTMLDialogElement.prototype.showModal !== 'function'
      || typeof requestAnimationFrame !== 'function') onComplete();
    else setOpen(true);
  }
  return <section className="a4-reader__interaction" aria-label={note ? '藏好最后一页笔记' : '走向门外'}>
    <button type="button" onClick={enter}>{note ? '把笔记藏到消防箱后' : '走向门外，听完广播'}</button>
    {open && <Crossing mode={mode} onExit={() => setOpen(false)} onComplete={onComplete} />}
  </section>;
}

function Crossing({ mode, onComplete, onExit }: Props & { onExit: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const [packed, setPacked] = useState(0);
  const [missing, setMissing] = useState(false);
  const note = mode === 'note';
  const { floor, goal, image } = paths[mode];
  const { actor, pain, recover, walkTo } = useEscapeSteps(mode, packed > 0);
  const caught = pain === 'caught';
  const close = nearGoal(mode, actor);
  const detail = note && close;
  const photo = assetLoader.get(detail && !packed ? 'IMG_A4_T09_003' : image)?.src;
  const action = caught ? '撑住，站起来' : close ? note ? wrapping[packed] : '迈向门槛'
    : note ? '靠近消防箱' : '走向亮处';
  const hint = caught ? '右腿又撑不住了。' : detail ? ['最后一页', '袋口还没封好', '消防箱背后的缝隙'][packed]
    : close ? '只有几步了。' : note ? '右手边的消防箱' : pain === 'limp' ? '脚步声更近了。' : '门外就是春天。';

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    primary.current?.focus();
    return () => node.close();
  }, []);

  function act() {
    if (caught) { recover(); return; }
    if (!close) { walkTo(goal); return; }
    if (note && packed < 2) {
      playSiteCue('paper');
      setPacked(packed + 1);
      return;
    }
    playSiteCue(note ? 'paper' : 'left');
    dialog.current?.close();
    onExit();
    onComplete();
  }
  function ground(event: MouseEvent<HTMLDivElement>) {
    if (detail || caught) { act(); return; }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 1000 / rect.width;
    const y = (event.clientY - rect.top) * 1000 / rect.height;
    const atTarget = note ? x > 530 : y < 505;
    if (close && atTarget) act();
    else walkTo(atTarget ? goal : { x, y });
  }

  return <dialog ref={dialog} className="a4-crossing" aria-label={note ? '走廊拐角' : '一层出口'}
    data-mode={mode} data-pain={pain} data-detail={detail} data-packed={packed}
    onCancel={onExit} onKeyDown={event => {
      if (event.key.toLowerCase() === 'e' && !event.ctrlKey && !event.altKey && !event.metaKey) {
        event.preventDefault();
        if (!event.repeat) act();
      }
    }}>
    <div className="a4-crossing__scene" onClick={ground}>
      {photo && !missing ? <img className="a4-crossing__photo" src={photo} alt={note ? '拐角右边的消防箱' : '走廊尽头的光'}
        onError={() => setMissing(true)} /> : <span className="a4-crossing__lost">视线模糊，仍可循声前行</span>}
      {!detail && <>
        <Walker actor={actor} floor={floor} room={note ? 'corner' : 'hall'} low={note || caught} />
        <i className="a4-crossing__mark" style={{ left: goal.x / 10 + '%', top: goal.y / 10 + '%' }} />
      </>}
      {detail && packed > 0 && <i className="a4-crossing__packet" aria-hidden="true" />}
      {caught && <span className="a4-crossing__memory">黄子山，你可以的。<br />王澳，你可以的。</span>}
    </div>
    <footer>
      <div><strong aria-live="polite">{hint}</strong>
        <small>{detail || caught ? 'E · ' + action : '点地移动 / WASD 或方向键　E 互动'}</small>
      </div>
      <button type="button" ref={primary} onClick={act} onKeyDown={e => {
        if (e.repeat && e.key === 'Enter') e.preventDefault();
      }}>{action}</button>
      <button type="button" onClick={onExit}>返回</button>
    </footer>
  </dialog>;
}
