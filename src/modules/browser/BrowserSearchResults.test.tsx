import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { BrowserSearchResults } from './BrowserSearchResults';

describe('offline search results', () => {
  it('shows three related entries, two archived distractors, or a return from a no-match', async () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    const onHome = vi.fn();
    const render = (query: string) => act(async () => {
      root.render(createElement(BrowserSearchResults, { query, stage: null, onOpen: () => undefined, onHome }));
    });
    try {
      await render('XX县 4月19日 失联');
      expect(host.querySelectorAll('.browser-result')).toHaveLength(3);
      expect(host.querySelector('.browser-result')?.textContent).toContain('徒步者失联');
      await render('XX县 天气');
      expect(host.querySelectorAll('.browser-result')).toHaveLength(2);
      expect(host.querySelector('.chacha-results__notice')?.textContent).toBe('可能与你要找的内容无关');
      await render('查不到的关键词');
      expect(host.querySelector('.browser-empty')?.textContent).toContain('没有找到与「查不到的关键词」相关的结果');
      await act(async () => { host.querySelector<HTMLAnchorElement>('.browser-empty a')?.click(); });
      expect(onHome).toHaveBeenCalledOnce();
    } finally {
      await act(async () => { root.unmount(); });
    }
  });
});
