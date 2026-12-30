import { useMemo, useSyncExternalStore } from 'react';

const mediaQuery = '(min-width: 960px) and (min-height: 630px)';
const noViewport = () => false;

/** Keep scene controllers mounted when switching between the two layouts. */
export function useWideInvestigation(enabled = true) {
  const viewport = useMemo(() => {
    const query = enabled && typeof window !== 'undefined' ? window.matchMedia?.(mediaQuery) : undefined;
    return {
      subscribe(update: () => void) {
        query?.addEventListener?.('change', update);
        return () => query?.removeEventListener?.('change', update);
      },
      matches: () => query?.matches ?? false,
    };
  }, [enabled]);
  return useSyncExternalStore(viewport.subscribe, viewport.matches, noViewport);
}
