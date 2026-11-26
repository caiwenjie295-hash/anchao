import type { AppState } from '../core/types';

export const firstActClues = {
  missing: { seed: 'XX县', pageId: 'PAGE_A1_E_001' },
  route: { seed: '鸡公岭北侧入口', pageId: 'PAGE_A1_E_002' },
} as const;

export type FirstActClueSearch = (typeof firstActClues)[keyof typeof firstActClues];

export function getFirstActClueSearch(state: AppState): FirstActClueSearch | undefined {
  const { act, phase, flags } = state.game;
  if (act !== 1 || !['C', 'D', 'E'].includes(phase) || !flags.FLAG_A1_MAIL_XIAOA_OPENED) return;
  if (!flags.FLAG_A1_NEWS_FOUND) return firstActClues.missing;
  if (!flags.FLAG_A1_ROUTE_INFO_FOUND) return firstActClues.route;
}

const compact = (value: string) => value.toLowerCase().replace(/[\s\p{P}\p{Z}]+/gu, '');
const firstActTerms = /xx县|2020年?|4月19日|王澳|小a|失踪|失联|鸡公岭(?:北侧入口|北入口)?|北线|徒步/gu;

/** Index only discovered vocabulary. Arbitrary input remains a genuine no-match. */
export function findFirstActClueQuery(value: string): string | undefined {
  const input = compact(value);
  if (!input || input.replace(firstActTerms, '') !== '') return;
  if (input.includes('鸡公岭') || input.includes('北线')) {
    return /北线|徒步/u.test(input) ? '鸡公岭徒步' : '鸡公岭';
  }
  if (input.includes('徒步')) return '徒步失踪';
  if (/4月19日|2020/u.test(input) && /xx县|失踪|失联/u.test(input)) return '2020 XX县失踪';
  if (/失踪|失联/u.test(input)) return input.includes('xx县') ? 'XX县失踪' : '徒步失踪';
  if (/xx县|4月19日|2020/u.test(input)) return 'XX县 鸡公岭';
}
