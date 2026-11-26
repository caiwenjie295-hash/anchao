import type { Act2Stage } from '../../core/types';
import { browserPageById, getResultsForQuery, normalizeSearchQuery, type BrowserPage } from '../../data/browserData';
import { countyName, firstActClues, replaceLegacyCountyName, type FirstActClueSearch } from '../../data/searchClues';

const missing = {
  query: `${countyName} 4月19日 失联`,
  pages: ['PAGE_A1_E_001', 'PAGE_A1_E_012', 'PAGE_A1_E_019'],
};
const route = {
  query: '鸡公岭 北线 徒步',
  pages: ['PAGE_A1_E_002', 'PAGE_A1_E_005', 'PAGE_A1_E_016'],
};

// Presentation shortcuts only. Full-page text and the original search index stay in data/.
const background = [
  { query: `${countyName} 天气`, pages: ['PAGE_A1_E_004', 'PAGE_A1_E_007'] },
  { query: `${countyName} 美食 推荐`, pages: ['PAGE_A1_E_010', 'PAGE_A1_E_020'] },
  { query: '石门沟 徒步者', pages: ['PAGE_A1_E_009', 'PAGE_A1_E_011'] },
  { query: '4月19日 是什么日子', pages: ['PAGE_A1_E_020', 'PAGE_A1_E_017'] },
];

export function searchHistorySuggestions(clues: FirstActClueSearch | undefined, knownQueries: readonly string[], history: readonly string[]): string[] {
  const active = clues === firstActClues.missing ? missing : clues === firstActClues.route ? route : undefined;
  const general = background.map(({ query }) => query);
  if (active) return [active.query, ...general];
  return [...new Set([...knownQueries, ...history.map(replaceLegacyCountyName), ...general, '鸡公岭'])].slice(0, 5);
}

export function searchPageResults(query: string, stage: Act2Stage | null): { pages: BrowserPage[]; unrelated: boolean } {
  const term = normalizeSearchQuery(query);
  const noise = background.find((entry) => normalizeSearchQuery(entry.query) === term);
  const entry = noise ?? [missing, route].find(({ query: label }) => normalizeSearchQuery(label) === term);
  if (!entry) return { pages: getResultsForQuery(query, stage), unrelated: false };
  const pages = entry.pages.map((id) => browserPageById.get(id)).filter((page): page is BrowserPage => Boolean(page));
  return { pages, unrelated: Boolean(noise) };
}
