import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AppState } from '../core/types';
import { eventBus } from '../core/eventBus';
import { motherTurn } from '../data/wechatData';
import { guidance, includesTarget, thoughtStage } from './thoughts';
import './guidance.css';

const editing = 'input:not([type="range"]), textarea, select, [contenteditable], [role="textbox"]';
const modal = '[aria-modal="true"], dialog[open]';
const reading = '.app-window--active :is(.mail-detail, .browser-page, .notepad-app, .wechat-chat__messages)';
const unavailable = () => document.hidden || !!document.querySelector(modal);
const typing = () => document.activeElement?.closest(editing);
const inSearch = () => document.activeElement?.matches('#browser-search, .mail-search input, .chacha-search input');

type Props = { active: boolean; opening: boolean; state: AppState };
type Help = 'hint' | 'steps' | null;

export function Ideas({ active, opening, state }: Props) {
  const stage = thoughtStage(state);
  const app = state.desktop.activeAppId;
  const turn = motherTurn(state.game);
  const [matched, setMatched] = useState(false);
  const [help, setHelp] = useState<Help>(null);
  const [line, setLine] = useState('');
  const [glow, setGlow] = useState(false);
  const [load, setLoad] = useState(0);
  const guide = guidance(state, stage, matched);
  const button = useRef<HTMLButtonElement>(null);
  const inputTime = useRef(-Infinity);
  const pendingIntro = useRef(false);
  const progress = useRef({ elapsed: 0, best: 0, misses: 0, offered: false });
  const spoken = useRef(new Set<string>());
  const { cursor } = guide;
  const key = stage + ':' + cursor;

  useEffect(() => eventBus.on('save:imported', () => setLoad(n => n + 1)), []);
  useEffect(() => {
    if (opening) pendingIntro.current = true;
    spoken.current.clear();
    setMatched(false);
    setHelp(null);
    setGlow(false);
    // The fallback incoming message at 35 s isn't player progress.
    const idleDelivery = stage === 'unread' && progress.current.elapsed >= 34000;
    progress.current = { elapsed: idleDelivery ? 34500 : 0, best: 0, misses: 0, offered: false };
    inputTime.current = -Infinity;
  }, [stage, turn, opening, load]);

  // A new milestone buys time once. Opening and closing unrelated apps does not.
  useEffect(() => {
    if (progress.current.best >= cursor || cursor === 0) return;
    Object.assign(progress.current, { elapsed: 0, best: cursor, offered: false });
    setGlow(false);
  }, [cursor, stage, turn, load]);

  useEffect(() => {
    setLine('');
    if (!active) { setHelp(null); return; }
    const intro = stage === 'evening' && pendingIntro.current && !app;
    pendingIntro.current = false;
    if (!guide.line || spoken.current.has(key) || (stage === 'evening' && !intro)) return;
    const say = () => {
      if (unavailable() || (typing() && (!inSearch() || performance.now() - inputTime.current < 750))) return;
      spoken.current.add(key);
      setLine(guide.line);
    };
    if (intro) say();
    else {
      const wait = window.setTimeout(say, 600);
      return () => window.clearTimeout(wait);
    }
  }, [active, app, key, stage, guide.line, load]);

  useEffect(() => {
    if (!line) return;
    const end = window.setTimeout(() => setLine(''), 5100);
    return () => window.clearTimeout(end);
  }, [line]);

  useEffect(() => {
    if (!active) return;
    let readingGrace = 0;
    let startedReading = false;
    const offer = () => {
      progress.current.offered = true;
      setGlow(false);
      setLine('');
      setHelp('steps');
    };
    const off = eventBus.on('browser:searched', ({ query }) => {
      if (stage !== 'news' && stage !== 'route') return;
      const hit = includesTarget(stage, query);
      setMatched(hit);
      progress.current.misses = hit ? 0 : progress.current.misses + 1;
      if (hit) setHelp(null);
      else if (progress.current.misses === 2 && !unavailable()) offer();
    });
    const input = (event: Event) => {
      const target = event.target;
      inputTime.current = performance.now();
      setLine('');
      if (stage === 'letter' && target instanceof HTMLInputElement && target.matches('.mail-search input')) {
        const hit = target.value.trim().toLowerCase() === '小a';
        setMatched(hit);
        if (hit) setHelp(null);
      }
    };
    const read = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(reading)) readingGrace = 12000;
    };
    const timer = window.setInterval(() => {
      const p = progress.current;
      if (p.offered || unavailable() || (typing() && (!inSearch() || performance.now() - inputTime.current < 2500))) return;
      const reader = document.querySelector(reading);
      if (reader && !startedReading && stage !== 'talk') {
        startedReading = true;
        readingGrace = 15000;
      }
      if (reader && readingGrace > 0) { readingGrace -= 500; return; }
      p.elapsed += 500;
      if (p.elapsed >= 35000) offer();
      else if (p.elapsed >= 20000) setGlow(true);
    }, 500);
    const interrupt = () => setLine('');
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || unavailable()) return;
      if (event.target instanceof Element && event.target.closest(editing)) return;
      if (event.key.toLowerCase() === 'h') button.current?.click();
      else if (event.key === 'Escape') { interrupt(); setHelp(null); }
    };
    document.addEventListener('visibilitychange', interrupt);
    document.addEventListener('pointerdown', interrupt, true);
    document.addEventListener('input', input);
    document.addEventListener('scroll', read, true);
    document.addEventListener('keydown', shortcut);
    return () => {
      off();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', interrupt);
      document.removeEventListener('pointerdown', interrupt, true);
      document.removeEventListener('input', input);
      document.removeEventListener('scroll', read, true);
      document.removeEventListener('keydown', shortcut);
    };
  }, [active, stage, load]);

  function think() {
    if (!active || unavailable()) return;
    setLine('');
    setGlow(false);
    if (help === 'steps') progress.current.offered = true;
    setHelp(current => current === 'hint' ? 'steps' : current === 'steps' ? null : 'hint');
  }

  const currentStep = help && stage === 'talk' && app === 'wechat' &&
    !document.querySelector('.app-window--active [data-reply]') ? 1 : cursor;
  const close = () => {
    progress.current.offered = true;
    setHelp(null);
    button.current?.focus();
  };
  return <>
    <button className="desk-ideas" ref={button} aria-keyshortcuts="H" aria-label="想一想" title="想一想 (H)"
      data-glow={glow && !help || undefined} data-intro={stage === 'evening' && !!line || undefined}
      aria-expanded={!!help} onClick={think}><kbd>H</kbd><span>想一想</span></button>
    {active && createPortal(<>
      <div className="desk-thought" role="status" aria-live="polite" aria-atomic="true">
        {line && !help && <p key={line} data-window={!!app || undefined} data-raised={app === 'photos' || !!document.querySelector('.desk-notice') || undefined}>{line}</p>}
      </div>
      {help && <aside className="desk-guide" data-stage={stage} aria-label="当前操作帮助" aria-live="polite">
        <header><span>{help === 'steps' ? '操作清单' : '下一步'}</span>
          <button aria-label="关闭操作帮助" onClick={close}>×</button>
        </header>
        {help === 'steps' ? <>
          <h3>{guide.title}</h3>
          <ol>{guide.steps.map((step, i) => <li key={step} data-done={i < currentStep || undefined}
            aria-current={i === currentStep ? 'step' : undefined}>
            <span>{i < currentStep ? '✓' : i + 1}</span>{step}</li>)}</ol>
        </> : <p>{guide.steps[currentStep]}</p>}
        <button className="desk-guide-action" onClick={help === 'steps' ? close : think}>{help === 'hint' ? '查看操作清单' : '知道了'}</button>
      </aside>}
    </>, document.body)}
  </>;
}
