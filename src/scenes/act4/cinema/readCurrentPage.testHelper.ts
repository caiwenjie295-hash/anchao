import { act } from 'react';
import { expect } from 'vitest';

/** Traverse every visible beat without advancing to the next saved page. */
export async function readCurrentPage(host: HTMLElement, block: string) {
  const selector = '[data-block-id="' + block + '"] .a4-reader__segment-pages';
  const page = host.querySelector<HTMLElement>(selector)!;
  const current = page.dataset.activePage;
  const paragraphs = new Map<string, string>();
  for (let step = 0; step < 80; step++) {
    expect(page.dataset.activePage).toBe(current);
    for (const line of page.querySelectorAll<HTMLElement>('[data-reader-active=true] [data-source-paragraph]')) {
      const key = line.dataset.sourceParagraph!;
      paragraphs.set(key, (paragraphs.get(key) ?? '') + line.textContent);
    }
    const next = host.querySelector<HTMLButtonElement>('[data-action-id*="_BEAT_"]');
    if (!next) return [...paragraphs.values()];
    await act(async () => { next.click(); });
  }
  throw new Error('Page did not finish within 80 beats');
}
