// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

describe('versioned game-only service worker', () => {
  it('serves the active version cache and leaves navigation, foreign paths, entry and manifest requests alone', async () => {
    const handlers = new Map();
    const version = 'a'.repeat(64);
    const cached = new Response('verified photo');
    const match = vi.fn(async () => cached);
    const open = vi.fn(async () => ({ match }));
    const network = vi.fn();
    runInNewContext(await readFile(new URL('../../public/anchao-preload-sw.js', import.meta.url), 'utf8'), {
      URL, self: { location: { href: `https://host.test/AnChao/anchao-preload-sw.js?version=${version}` }, addEventListener: (name, handler) => handlers.set(name, handler) },
      caches: { open }, fetch: network,
    });
    const fetchEvent = (url, mode = 'cors', method = 'GET') => ({ request: { url, mode, method }, respondWith: vi.fn() });
    for (const [url, mode, method] of [
      ['https://host.test/AnChao/', 'navigate', 'GET'], ['https://host.test/AnChao/index.html', 'cors', 'GET'],
      ['https://host.test/AnChao/anchao-preload-manifest.json', 'cors', 'GET'], ['https://host.test/AnChao/anchao-preload-sw.js', 'cors', 'GET'],
      ['https://host.test/Other/assets/x.webp', 'cors', 'GET'], ['https://foreign.test/AnChao/assets/x.webp', 'cors', 'GET'],
      ['https://host.test/AnChao/assets/x.webp?old=1', 'cors', 'GET'], ['https://host.test/AnChao/assets/x.webp', 'cors', 'POST'],
    ]) {
      const event = fetchEvent(url, mode, method);
      handlers.get('fetch')(event);
      expect(event.respondWith).not.toHaveBeenCalled();
    }
    const event = fetchEvent('https://host.test/AnChao/assets/x.webp');
    handlers.get('fetch')(event);
    expect(await event.respondWith.mock.calls[0][0]).toBe(cached);
    expect(open).toHaveBeenCalledWith(`anchao-preload:${encodeURIComponent('https://host.test/AnChao/')}:${version}`);
    expect(network).not.toHaveBeenCalled();
  });

  it('lets explicit preload requests bypass an older cache entry', async () => {
    const handlers = new Map();
    const version = 'b'.repeat(64);
    const match = vi.fn(async () => new Response('stale cached bytes'));
    const open = vi.fn(async () => ({ match }));
    const network = vi.fn(async () => new Response('fresh network bytes'));
    runInNewContext(await readFile(new URL('../../public/anchao-preload-sw.js', import.meta.url), 'utf8'), {
      URL, self: { location: { href: `https://host.test/AnChao/anchao-preload-sw.js?version=${version}` }, addEventListener: (name, handler) => handlers.set(name, handler) },
      caches: { open }, fetch: network,
    });
    const event = {
      request: { url: 'https://host.test/AnChao/assets/x.webp', mode: 'cors', method: 'GET', headers: new Headers({ 'X-Anchao-Preload': '1' }) },
      respondWith: vi.fn(),
    };
    handlers.get('fetch')(event);
    expect(event.respondWith).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(match).not.toHaveBeenCalled();
  });

  it('falls back to the network when CacheStorage reads fail', async () => {
    const handlers = new Map();
    const version = 'c'.repeat(64);
    const fresh = new Response('network fallback');
    const open = vi.fn(async () => { throw new Error('storage unavailable'); });
    const network = vi.fn(async () => fresh);
    runInNewContext(await readFile(new URL('../../public/anchao-preload-sw.js', import.meta.url), 'utf8'), {
      URL, self: { location: { href: `https://host.test/AnChao/anchao-preload-sw.js?version=${version}` }, addEventListener: (name, handler) => handlers.set(name, handler) },
      caches: { open }, fetch: network,
    });
    const event = { request: { url: 'https://host.test/AnChao/assets/x.webp', mode: 'cors', method: 'GET', headers: new Headers() }, respondWith: vi.fn() };
    handlers.get('fetch')(event);
    expect(await event.respondWith.mock.calls[0][0]).toBe(fresh);
    expect(network).toHaveBeenCalledTimes(1);
  });

  it('serves requested bytes from a preloaded video without changing the cached file', async () => {
    const handlers = new Map();
    const version = 'd'.repeat(64);
    const url = 'https://host.test/AnChao/assets/interview.webm';
    const cached = new Response('0123456789', { headers: { 'Content-Type': 'video/webm' } });
    const network = vi.fn();
    runInNewContext(await readFile(new URL('../../public/anchao-preload-sw.js', import.meta.url), 'utf8'), {
      URL, Headers, Response, self: { location: { href: `https://host.test/AnChao/anchao-preload-sw.js?version=${version}` }, addEventListener: (name, handler) => handlers.set(name, handler) },
      caches: { open: async () => ({ match: async () => cached.clone() }) }, fetch: network,
    });
    const respond = (headers) => {
      const event = { request: new Request(url, { headers }), respondWith: vi.fn() };
      handlers.get('fetch')(event);
      return event.respondWith.mock.calls[0]?.[0];
    };

    for (const [range, contentRange, body] of [
      ['bytes=0-0', 'bytes 0-0/10', '0'],
      ['bytes=3-5', 'bytes 3-5/10', '345'],
      ['bytes=7-', 'bytes 7-9/10', '789'],
      ['bytes=-2', 'bytes 8-9/10', '89'],
      ['bytes=8-99', 'bytes 8-9/10', '89'],
    ]) {
      const response = await respond({ Range: range });
      expect(response.status, range).toBe(206);
      expect(response.headers.get('Content-Range')).toBe(contentRange);
      expect(response.headers.get('Content-Length')).toBe(String(body.length));
      expect(response.headers.get('Content-Type')).toBe('video/webm');
      expect(await response.text()).toBe(body);
    }

    const unsatisfiable = await respond({ Range: 'bytes=10-' });
    expect(unsatisfiable.status).toBe(416);
    expect(unsatisfiable.headers.get('Content-Range')).toBe('bytes */10');
    expect(respond({ Range: 'bytes=0-0,5-5' })).toBeUndefined();
    expect(respond({ Range: 'bytes=0-0', 'If-Range': '"previous-version"' })).toBeUndefined();
    const full = await respond({});
    expect(full.status).toBe(200);
    expect(await full.text()).toBe('0123456789');
    expect(network).not.toHaveBeenCalled();
  });
});
