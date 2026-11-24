import type { AppState } from '../core/types';

export const firstActClues = {
  missing: { question: '小 A 去了 XX县，之后有没有消息？', terms: ['XX县', '4月19日', '失联'], fallback: 'XX县 失联' },
  route: { question: '从小 A 最后出现的入口进山，要走多远？', terms: ['鸡公岭北侧入口', '北线', '徒步'], fallback: '鸡公岭 徒步' },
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

export function getSearchRefinement(query: string, clues: FirstActClueSearch): { label: string; query: string } | undefined {
  const definition = findFirstActClueQuery(query);
  if (!definition) return;
  if (clues === firstActClues.missing && definition === 'XX县 鸡公岭') return { label: '加上「失联」，缩小范围', query: `${query} 失联` };
  if (clues === firstActClues.missing && definition === '徒步失踪') return { label: '加上「XX县」，缩小范围', query: clues.fallback };
  if (clues === firstActClues.route && definition === '鸡公岭') return { label: '加上「徒步」，查路线', query: `${query} 徒步` };
}
