import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AppState } from '../core/types';
import { eventBus } from '../core/eventBus';
import { openingLine, thoughts, thoughtStage } from './thoughts';

const editing = 'input, textarea, select, [contenteditable], [role="textbox"]';
const modal = '[aria-modal="true"], dialog[open]';
const reading = '.app-window--active :is(.mail-detail, .browser-page, .wechat-chat__messages, .notepad-app, .photo-controls)';

type Props = { active: boolean; opening: boolean; state: AppState };
type Thought = { text: string; raised: boolean };

export function Ideas({ active, opening, state }: Props) {
  const stage = thoughtStage(state);
  const app = state.desktop.activeAppId;
  const [line, setLine] = useState<Thought | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pendingIntro = useRef(false);
  const progress = useRef({ stage, elapsed: 0, next: 0 });
  const [load, setLoad] = useState(0);

  useEffect(() => eventBus.on('save:imported', () => {
    pendingIntro.current = false;
    setLoad(n => n + 1);
  }), []);

  useEffect(() => {
    if (opening) pendingIntro.current = true;
    progress.current = { stage, elapsed: 0, next: 0 };
  }, [stage, opening, load]);

  function think() {
    if (!active || document.hidden || document.querySelector(modal)) return;
    const lines = thoughts[stage];
    const cursor = progress.current;
    const text = lines[Math.min(cursor.next, lines.length - 1)];
    if (line?.text === text) return;
    cursor.next = Math.min(cursor.next + 1, lines.length);
    setLine({ text, raised: app === 'photos' || Boolean(document.querySelector('.desk-notice')) });
  }

  useEffect(() => {
    if (!line) return;
    const end = window.setTimeout(() => setLine(null), 5100);
    return () => window.clearTimeout(end);
  }, [line]);

  useEffect(() => {
    setLine(null);
    if (!active) return;
    const cursor = progress.current;
    const lines = thoughts[stage];
    const intro = pendingIntro.current && stage === 'evening' && !app && !document.hidden;
    pendingIntro.current = false;
    let followUp = 0;
    const interrupt = () => {
      window.clearTimeout(followUp);
      setLine(null);
    };
    const onInteraction = (event: Event) => {
      if (event.target instanceof Node && button.current?.contains(event.target)) return;
      interrupt();
    };
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof Element && event.target.closest(editing)) return;
      if (event.key.toLowerCase() === 'h') {
        window.clearTimeout(followUp);
        button.current?.click();
      } else if (event.key === 'Escape') interrupt();
    };

    if (intro) {
      setLine({ text: openingLine, raised: false });
      followUp = window.setTimeout(() => {
        if (cursor.next || document.hidden || document.querySelector(modal)) return;
        cursor.next = 1;
        setLine({ text: lines[0], raised: false });
      }, 6000);
    }

    // Count only quiet foreground time. Turning a page or switching apps does
    // not restart the same hints. Reading and editing never consume the delay.
    let timer = 0;
    if (stage !== 'evening' && cursor.next < lines.length) {
      timer = window.setInterval(() => {
        if (cursor.next >= lines.length) { window.clearInterval(timer); return; }
        if (document.hidden || document.activeElement?.closest(editing) ||
          document.querySelector(modal + ', .desk-notice, ' + reading)) return;
        cursor.elapsed += 500;
        const firstDelay = stage === 'unread' ? 30_000 : 1500;
        if (cursor.elapsed < (cursor.next === 0 ? firstDelay : cursor.next * 45_000)) return;
        setLine({ text: lines[cursor.next++], raised: false });
      }, 500);
    }
    document.addEventListener('visibilitychange', interrupt);
    document.addEventListener('pointerdown', onInteraction, true);
    document.addEventListener('focusin', onInteraction, true);
    document.addEventListener('keydown', shortcut);
    return () => {
      window.clearTimeout(followUp);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', interrupt);
      document.removeEventListener('pointerdown', onInteraction, true);
      document.removeEventListener('focusin', onInteraction, true);
      document.removeEventListener('keydown', shortcut);
    };
  }, [active, app, opening, stage, load]);

  return <>
    <button className="desk-ideas" ref={button} aria-keyshortcuts="H" aria-label="想一想" title="想一想 (H)"
      onClick={think}><kbd>H</kbd><span>想一想</span></button>
    {active && createPortal(<div className="desk-thought" role="status" aria-live="polite" aria-atomic="true">
      {line && <p key={line.text} data-raised={line.raised || undefined}>{line.text}</p>}
    </div>, document.body)}
  </>;
}
