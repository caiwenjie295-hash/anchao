export type T07Flow =
  | { screen: 'archive' | 'video' | 'trip' }
  | { screen: 'compare' | 'merging'; frameId: string };

export type T07FlowAction =
  | { type: 'open-video' | 'back' | 'show-archive' | 'resolve-match' | 'file-evidence' | 'open-trip' }
  | { type: 'compare-shot'; frameId: string };

export function t07ArchiveFlow(state: T07Flow, action: T07FlowAction): T07Flow {
  switch (action.type) {
    case 'open-video': return state.screen === 'archive' ? { screen: 'video' } : state;
    case 'compare-shot':
      return state.screen === 'video' || state.screen === 'archive'
        ? { screen: 'compare', frameId: action.frameId } : state;
    case 'back':
      if (state.screen === 'compare') return { screen: 'video' };
      return state.screen === 'video' || state.screen === 'trip' ? { screen: 'archive' } : state;
    case 'show-archive': return state.screen !== 'merging' ? { screen: 'archive' } : state;
    case 'resolve-match':
      return state.screen === 'compare' ? { screen: 'merging', frameId: state.frameId } : state;
    case 'file-evidence':
      return state.screen === 'merging' ? { screen: 'archive' } : state;
    case 'open-trip':
      return state.screen === 'merging' ? state : { screen: 'trip' };
  }
}
