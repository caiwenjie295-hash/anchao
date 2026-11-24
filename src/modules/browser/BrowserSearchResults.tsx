import type { CSSProperties, ReactNode } from 'react';
import { assetLoader } from '../../core/assetLoader';
import type { Act2Stage } from '../../core/types';
import type { SearchGuidance } from '../../data/searchGuidance';
import { getResultsForQuery, type BrowserPage } from '../../data/browserData';
import { siteMarkForName } from '../../data/visualIdentityData';
import { VisualIcon } from '../../components/VisualIcon';
import { PAGE_TYPE_LABEL, resultShowsKeywords, resultVariantFor, siteIdentity, urlCrumbs } from './browserPresentation';

function ResultItem({ page, onOpen }: { page: BrowserPage; onOpen: (pageId: string) => void }) {
  const identity = siteIdentity(page);
  const variant = resultVariantFor(page.pageType);
  const crumbs = urlCrumbs(page.url);
  const thumbnail = page.images?.[0] ? assetLoader.get(page.images[0].assetId)?.src ?? null : null;
  return <button type="button" className={`browser-result browser-result--${variant}`} style={{ '--browser-site-hue': identity.hue } as CSSProperties} onClick={() => onOpen(page.id)}>
    <span className="browser-result__origin">
      <span className="browser-result__logo" aria-hidden="true"><VisualIcon name={siteMarkForName(identity.name)} size={18} /></span>
      <span className="browser-result__site">{identity.name}</span>
      {variant === 'report' && <time className="browser-result__date" dateTime={page.publishedAt}>{page.publishedAt}</time>}
    </span>
    <span className="browser-result__title">{page.headline}</span>
    {variant === 'reference' && crumbs.length > 0 && <span className="browser-result__path">{crumbs.join(' › ')}</span>}
    <span className="browser-result__summary">
      <span className="browser-result__snippet">{page.snippet}</span>
      {thumbnail && <span className="browser-result__thumb"><img src={thumbnail} alt="" /></span>}
    </span>
    {resultShowsKeywords(page.pageType) && page.keywords.length > 0 && <span className="browser-result__keywords">{page.keywords.map((keyword) => <span key={keyword}>{keyword}</span>)}</span>}
    <span className="browser-result__footer">
      <span className="browser-result__kind">{PAGE_TYPE_LABEL[page.pageType]}</span>
      {variant !== 'report' && <time className="browser-result__date" dateTime={page.publishedAt}>{page.publishedAt}</time>}
      {variant === 'thread' && <span className="browser-result__count">{page.body.length} 条发言</span>}
    </span>
  </button>;
}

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

export function BrowserSearchResults({ query, stage, onOpen, searchGuidance = [], onSearch = () => undefined, continuation }: {
  query: string;
  stage: Act2Stage | null;
  onOpen: (pageId: string) => void;
  searchGuidance?: readonly SearchGuidance[];
  onSearch?: (query: string) => void;
  continuation?: ReactNode;
}) {
  const results = getResultsForQuery(query, stage);
  const sourceCount = new Set(results.map((page) => page.domain)).size;
  return <section className="browser-results" aria-live="polite">
    <header className="browser-results__summary">
      <p>网页搜索</p>
      <h2>{query}</h2>
      <p className="browser-results__stats">
        <span>{results.length ? `${results.length} 条结果` : '没有完全匹配的结果'}</span>
        {results.length > 0 && <span>来自 {sourceCount} 个来源</span>}
      </p>
    </header>
    {continuation ?? <SearchGuidancePanel guidance={searchGuidance} onSearch={onSearch} />}
    {results.length > 0 && <ol className="browser-results__list">{results.map((page) => <li key={page.id}><ResultItem page={page} onOpen={onOpen} /></li>)}</ol>}
    {results.length === 0 && !continuation && <p className="browser-empty">{searchGuidance.length ? '没有找到当前问题需要的材料。上方已列出本阶段可用的搜索词，可直接选择后重试。' : stage === 'search' ? '可以缩短关键词、交换词序，或先记下疑问再向当地人求证。' : '可以缩短关键词、交换词序，或回到当前任务查看已出现的搜索词。'}</p>}
  </section>;
}
