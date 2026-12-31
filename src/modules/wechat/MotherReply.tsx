import { useCallback, useEffect, useState } from 'react';
import type { StateManager } from '../../core/stateManager';
import { MOM_TURN, conversationTurns, motherTurn, XIAOA_MISSING_KNOWN_FLAG } from '../../data/wechatData';
import { feedback } from '../../media/desktopAct1Sound';

export function useMotherReply(manager: StateManager, turn: number, enabled: boolean) {
  const [visible, setVisible] = useState(!document.hidden);
  const next = conversationTurns[turn];
  const ready = enabled && visible && !!next;
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  const advance = useCallback(() => {
    const { game, desktop } = manager.getState();
    if (!ready || document.hidden || document.querySelector('dialog[open], [aria-modal="true"]') ||
      desktop.activeAppId !== 'wechat' || game.act !== 1 || game.flags[XIAOA_MISSING_KNOWN_FLAG] ||
      motherTurn(game) !== turn) return;
    manager.setFlag(MOM_TURN, turn + 1);
    if (next.from === 'mom') feedback('message');
  }, [manager, next, ready, turn]);

  useEffect(() => {
    if (!ready) return;
    if (next.from === 'mom') {
      // A modal can temporarily block delivery. A successful turn cleans up this timer.
      const timer = window.setInterval(advance, 600 + next.text.length * 46);
      return () => window.clearInterval(timer);
    }
    const send = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.isComposing || event.repeat || event.defaultPrevented ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], a, button:not(.wechat-send)') &&
        !event.target.closest('.wechat-conversation[aria-current], .wechat-chat__back')) return;
      event.preventDefault();
      advance();
      feedback('tick');
    };
    document.addEventListener('keydown', send);
    return () => document.removeEventListener('keydown', send);
  }, [advance, next, ready]);

  return { next: ready ? next : null, advance };
}
