import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

export const LIBRARY_MOTION_MS = 400;
const LIFT_MS = 175;

type Direction = 'prev' | 'next';
type ActiveTurn = { cancel: () => void; settle: () => void };

function copyPage(page: HTMLElement, face: HTMLElement) {
  const copy = page.cloneNode(true) as HTMLElement;
  for (const element of [copy, ...copy.querySelectorAll('*')]) {
    for (const name of element.getAttributeNames()) {
      if (name === 'id' || name.startsWith('data-')) element.removeAttribute(name);
    }
  }
  copy.classList.add('act2-library__turn-copy');
  face.replaceChildren(copy);
  copy.scrollTop = page.scrollTop;
}

function getPage(layer: HTMLElement, side: 'left' | 'right') {
  return layer.parentElement?.querySelector<HTMLElement>(
    `:scope > .act2-library__book-leaves > .act2-library__book-page--${side}`,
  );
}

export function useLibraryPageTurn(reducedMotion: boolean) {
  const turnLayerRef = useRef<HTMLDivElement>(null);
  const active = useRef<ActiveTurn | null>(null);

  useEffect(() => () => active.current?.cancel(), []);
  useEffect(() => {
    if (reducedMotion) active.current?.settle();
  }, [reducedMotion]);

  const cancelPageTurn = () => active.current?.cancel();
  const turnPage = (direction: Direction, commit: () => void) => {
    if (active.current) return;

    const layer = turnLayerRef.current;
    const fromSide = direction === 'next' ? 'right' : 'left';
    const toSide = direction === 'next' ? 'left' : 'right';
    const source = layer && getPage(layer, fromSide);
    if (reducedMotion || !layer || !source || !source.offsetWidth || typeof layer.animate !== 'function') {
      commit();
      return;
    }

    const bounds = layer.getBoundingClientRect();
    const pageBounds = source.getBoundingClientRect();
    const scaleX = bounds.width ? layer.offsetWidth / bounds.width : 1;
    const scaleY = bounds.height ? layer.offsetHeight / bounds.height : 1;
    const leaf = document.createElement('div');
    leaf.className = 'act2-library__turn-leaf';
    leaf.dataset.turnDirection = direction;
    leaf.style.top = `${(pageBounds.top - bounds.top) * scaleY}px`;
    leaf.style.width = `${source.offsetWidth}px`;
    leaf.style.height = `${source.offsetHeight}px`;
    if (direction === 'next') leaf.style.left = `${(pageBounds.left - bounds.left) * scaleX}px`;
    else leaf.style.right = `${(bounds.right - pageBounds.right) * scaleX}px`;

    const front = document.createElement('div');
    const back = document.createElement('div');
    front.className = 'act2-library__turn-face';
    back.className = 'act2-library__turn-face act2-library__turn-face--back';
    leaf.append(front, back);
    layer.replaceChildren(leaf);
    copyPage(source, front);
    let restingPage = source;
    restingPage.classList.add('act2-library__page--under-turn');

    const sign = direction === 'next' ? -1 : 1;
    const angle = (degrees: number) => `rotateY(${degrees * sign}deg)`;
    let animation = leaf.animate([{ transform: angle(0) }, { transform: angle(90) }], {
      duration: LIFT_MS,
      easing: 'ease-in',
      fill: 'forwards',
    });
    let committed = false;
    const finish = () => {
      if (active.current !== turn) return;
      active.current = null;
      animation.onfinish = null;
      animation.cancel();
      restingPage.classList.remove('act2-library__page--under-turn');
      layer.replaceChildren();
    };
    const turn = {
      cancel: finish,
      settle: () => {
        finish();
        if (!committed) commit();
      },
    };
    active.current = turn;

    animation.onfinish = () => {
      if (active.current !== turn) return;
      committed = true;
      restingPage.classList.remove('act2-library__page--under-turn');
      flushSync(commit);
      if (active.current !== turn) return;
      const destination = getPage(layer, toSide);
      if (!layer.isConnected || !destination) {
        finish();
        return;
      }
      copyPage(destination, back);
      restingPage = destination;
      restingPage.classList.add('act2-library__page--under-turn');
      const lift = animation;
      animation = leaf.animate([
        { transform: angle(90) },
        { transform: angle(180), width: `${destination.offsetWidth}px`, height: `${destination.offsetHeight}px` },
      ], {
        duration: LIBRARY_MOTION_MS - LIFT_MS,
        easing: 'ease-out',
        fill: 'forwards',
      });
      lift.onfinish = null;
      lift.cancel();
      animation.onfinish = finish;
    };
  };

  return { turnLayerRef, turnPage, cancelPageTurn };
}
