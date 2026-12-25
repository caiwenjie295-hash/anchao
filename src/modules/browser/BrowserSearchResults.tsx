import type { ReactNode } from 'react';
import type { Act2Stage } from '../../core/types';
import type { SearchGuidance } from '../../data/searchGuidance';
import { siteIdentity } from './browserPresentation';
import { BrowserSearchBrand } from './BrowserSearchBox';
import { searchPageResults } from './browserSearchCatalog';

export function SearchGuidancePanel({ guidance, onSearch, className = '' }: { guidance: readonly SearchGuidance[]; onSearch: (query: string) => void; className?: string }) {
  if (!guidance.length) return null;
  return <aside className={`browser-search-guidance${className ? ` ${className}` : ''}`} aria-label="当前可用搜索词">
    <p>接下来在浏览器搜：</p>
    <ul>{guidance.map(({ query, prompt }) => <li key={query}>
      <span>{prompt}</span>
      <button type="button" data-search-query={query} onClick={() => onSearch(query)}>搜索“{query}”</button>
    </li>)}</ul>
  </aside>;
}

export function BrowserSearchResults({ query, stage, onOpen, onHome, searchBox, visitedPageIds }: {
  query: string;
  stage: Act2Stage | null;
  onOpen: (pageId: string) => void;
  onHome?: (revealSuggestions?: boolean) => void;
  searchBox?: ReactNode;
  visitedPageIds?: readonly string[];
}) {
  const { pages, unrelated } = searchPageResults(query, stage);
  const sourceCount = new Set(pages.map((page) => page.domain)).size;
  return <section className="browser-results">
    <header className="chacha-results__header">
      <button type="button" onClick={() => onHome?.()} aria-label="返回搜索首页"><BrowserSearchBrand small /></button>
      {searchBox}
    </header>
    <div className="chacha-results__body">
      <header className="browser-results__summary">
        <h2 className="sr-only" tabIndex={-1}>{query}</h2>
        {pages.length > 0 && <p className="browser-results__stats">{pages.length} 条结果 · 来自 {sourceCount} 个来源</p>}
      </header>
      {unrelated && <p className="chacha-results__notice" role="status">可能与你要找的内容无关</p>}
      {pages.length > 0 ? <ol className="browser-results__list">
        {pages.map((page) => <li key={page.id} className="chacha-result">
          <div className="chacha-result__source">
            {siteIdentity(page).name}{page.publishedAt && <> · <time dateTime={page.publishedAt}>{page.publishedAt}</time></>}
            {visitedPageIds?.includes(page.id) && <span className="chacha-result__read">已浏览</span>}
          </div>
          <a className="browser-result" href={`#record-${page.id}`} onClick={(event) => { event.preventDefault(); onOpen(page.id); }}>
            {page.headline}
          </a>
          <p className="chacha-result__snippet">{page.snippet}</p>
        </li>)}
      </ol> : <div className="browser-empty chacha-results__empty">
        <p>没有找到与「{query}」相关的结果。</p>
        <a href="#offline-home" onClick={(event) => { event.preventDefault(); onHome?.(true); }}>返回首页，从历史搜索中选择</a>
      </div>}
    </div>
  </section>;
}
