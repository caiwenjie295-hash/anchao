import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react';

const controls = 'button, input, summary, a, textarea, select, [contenteditable], [role="button"], [role="dialog"], details, .a4-reader__interaction, .a4-reader__explanations, .a4-reader__final-recap';
const modal = '[aria-modal="true"], dialog[open], .investigation-shell[inert]';
interface Transport {
  identity: string;
  enabled: boolean;
  automatic: boolean;
  characters: number;
}

export function useCinemaTransport(ref: RefObject<HTMLDivElement | null>, { identity, enabled, automatic, characters }: Transport) {
  const [playing, setPlaying] = useState(false);
  const pause = useCallback(() => { if (playing) setPlaying(false); }, [playing]);
  const togglePlay = useCallback(() => setPlaying((current) => !current), []);

  useLayoutEffect(() => {
    const segment = ref.current?.querySelector<HTMLElement>('[data-reader-active="true"]');
    if (segment?.closest('[data-film="true"]') && segment.closest('.investigation-shell__scene')) {
      segment.focus({ preventScroll: true });
      const scene = segment.closest('.investigation-shell__scene');
      if (scene) scene.scrollTop = 0;
    }
  }, [identity, ref]);

  useEffect(() => {
    const reader = ref.current;
    const shell = reader?.closest<HTMLElement>('.investigation-shell');
    if (!reader || !shell) return;
    let idle: number;
    function wake() {
      if (!shell) return;
      shell.removeAttribute('data-idle');
      window.clearTimeout(idle);
      idle = window.setTimeout(() => shell.setAttribute('data-idle', 'true'), 4200);
    }
    function stopForOverlay() {
      if (document.hidden || document.querySelector(modal) || shell?.querySelector('details[open]:not(.a4-reader__background-note)')) pause();
    }
    function move(back: boolean) {
      if (!enabled || document.hidden || document.querySelector(modal)) return;
      const button = shell?.querySelector<HTMLButtonElement>(back
        ? '.a4-reader__previous-page'
        : '.investigation-shell__operations .investigation-navigation__action[data-action-state="ready"]');
      if (button && !button.disabled) button.click();
      else if (!back) reader?.querySelector<HTMLElement>('.a4-reader__interaction')?.scrollIntoView?.({ block: 'center' });
    }
    function handleKey(event: KeyboardEvent) {
      wake();
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.isComposing) return;
      if (!(event.target instanceof window.Element)) return;
      if (event.key === 'Escape') {
        pause();
        const details = shell?.querySelector<HTMLDetailsElement>('.a4-reader__index[open], .a4-reader__page-directory[open]');
        if (details) {
          details.open = false;
          details.querySelector('summary')?.focus();
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
      if (!enabled || ![' ', 'ArrowLeft', 'ArrowRight'].includes(event.key) || event.target.closest(controls)
        || (event.target !== document.body && !shell?.contains(event.target)) || document.querySelector(modal)) return;
      event.preventDefault();
      pause();
      move(event.key === 'ArrowLeft');
    }
    function handleClick(event: MouseEvent) {
      wake();
      if (!(event.target instanceof window.Element) || event.target.closest('.a4-cinema-play')) return;
      if (event.isTrusted || event.target.closest('.a4-reader__index, .a4-reader__page-directory, .a4-reader__return-current')) pause();
      const openMenu = shell?.querySelector<HTMLDetailsElement>('.a4-reader__index[open], .a4-reader__page-directory[open]');
      if (openMenu && !openMenu.contains(event.target)) {
        openMenu.open = false;
        return;
      }
      if (!reader?.contains(event.target) || event.target.closest(controls) || document.getSelection?.()?.toString()) return;
      if (event.target.closest('.a4-reader__segment-pages, .a4-reader__inline-art, [data-film="true"] .a4-reader__block')) move(false);
    }

    wake();
    const observer = new window.MutationObserver(stopForOverlay);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open', 'inert', 'aria-modal'], childList: true });
    document.addEventListener('visibilitychange', stopForOverlay);
    window.addEventListener('blur', pause);
    window.addEventListener('keydown', handleKey, true);
    shell.addEventListener('pointermove', wake);
    shell.addEventListener('pointerdown', wake);
    shell.addEventListener('focusin', wake);
    shell.addEventListener('click', handleClick);
    return () => {
      observer.disconnect();
      window.clearTimeout(idle);
      document.removeEventListener('visibilitychange', stopForOverlay);
      window.removeEventListener('blur', pause);
      window.removeEventListener('keydown', handleKey, true);
      shell.removeEventListener('pointermove', wake);
      shell.removeEventListener('pointerdown', wake);
      shell.removeEventListener('focusin', wake);
      shell.removeEventListener('click', handleClick);
    };
  }, [enabled, ref, pause]);

  useEffect(() => {
    if (!playing) return;
    const shell = ref.current?.closest('.investigation-shell');
    if (!automatic || document.hidden || document.querySelector(modal) || shell?.querySelector('details[open]:not(.a4-reader__background-note)')) {
      pause();
      return;
    }
    const timer = window.setTimeout(() => {
      const next = shell?.querySelector<HTMLButtonElement>('.investigation-navigation__action[data-action-id*="_NEXT_PAGE_"]');
      if (!next || next.disabled || document.hidden || document.querySelector(modal)) pause();
      else next.click();
    }, Math.max(4200, characters * 205 + 1400));
    return () => window.clearTimeout(timer);
  }, [playing, automatic, characters, identity, ref, pause]);

  return { playing, togglePlay, pause };
}
