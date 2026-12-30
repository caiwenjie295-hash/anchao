import { createDefaultWindow } from '../core/defaultState';
import type { AppState, DesktopWindow } from '../core/types';
import { sameWindowBounds } from '../components/windowGeometry';
import { MOM_TRIGGERED_FLAG } from '../data/wechatData';

export function storyClock({ game: { phase, flags }, modules: { scene } }: AppState) {
  if (scene.journeyStarted || ['G', 'H', 'I', 'J', 'K'].includes(phase)) {
    const times: Record<string, string> = { G: '09:20', H: '11:42', I: scene.currentSceneId ? '14:35' : '19:08', J: '19:24', K: '19:42' };
    return { date: '9月18日', time: times[phase] ?? '08:10' };
  }
  const time = phase === 'F' ? '21:37'
    : flags.FLAG_A1_ROUTE_INFO_FOUND ? '21:03'
    : flags.FLAG_A1_NEWS_FOUND ? '20:26'
    : flags.FLAG_A1_MAIL_XIAOA_OPENED ? '20:12'
    : flags[MOM_TRIGGERED_FLAG] ? '20:00' : '19:56';
  return { date: '9月17日', time };
}

// Derive only untouched window sizes. Dragged and resized bounds belong to the player.
export function desktopWindow(win: DesktopWindow, viewport: { width: number; height: number }): DesktopWindow {
  if (win.status !== 'normal' || !sameWindowBounds(win.bounds, createDefaultWindow(win.appId, 0).bounds)) return win;
  const wide = viewport.width >= 980;
  const width = Math.min(win.appId === 'wechat' ? 945 : 1140, viewport.width - (wide ? 180 : 0));
  const available = viewport.height - 64;
  const height = Math.min(win.appId === 'wechat' ? 675 : 760, available - (wide && available > 600 ? 64 : 0));
  const x = Math.round((viewport.width - width) / 2) + (wide ? 20 : 0);
  return { ...win, bounds: { x, y: Math.round((available - height) / 2), width, height } };
}
